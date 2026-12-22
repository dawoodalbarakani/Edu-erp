import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { BranchScopeGuard, JwtAuthGuard, PermissionsGuard, type VerifiedRequestUser } from '../common/guards/auth.guards';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { PrismaService } from '../infrastructure/database/prisma.service';

type ScopedRequest = Request & {
  user: VerifiedRequestUser;
  activeBranchId?: string;
  correlationId?: string;
};

type SchoolMetrics = {
  activeStudents: number;
  attendanceRecords: number;
  attendanceRate: number | null;
  outstandingAmount: number;
  overdueInvoices: number;
  currency: string;
};

type Insight = { id: string; severity: 'info' | 'warning' | 'critical'; title: string; summary: string; recommendation: string };

@ApiTags('AI School Intelligence')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('ai')
export class AiSchoolIntelligenceController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('school-insights')
  @RequirePermissions('reports.read')
  async getSchoolInsights(@Req() req: ScopedRequest) {
    const branchIds = req.activeBranchId ? [req.activeBranchId] : req.user.branchIds;
    const branchScope = {
      in: branchIds,
    };
    const tenantScope = { branch: { organization: { tenantId: req.user.tenantId } } };
    const since = new Date();
    since.setDate(since.getDate() - 30);
    since.setHours(0, 0, 0, 0);

    const [activeStudents, attendance, invoiceTotals, overdueInvoices, branch] = await Promise.all([
      this.prisma.student.count({
        where: { branchId: branchScope, status: 'active', branch: { organization: { tenantId: req.user.tenantId } } },
      }),
      this.prisma.attendance.groupBy({
        by: ['status'],
        where: { branchId: branchScope, date: { gte: since }, ...tenantScope },
        _count: { _all: true },
      }),
      this.prisma.studentInvoice.aggregate({
        where: { branchId: branchScope, ...tenantScope },
        _sum: { totalAmount: true, paidAmount: true },
      }),
      this.prisma.studentInvoice.count({
        where: { branchId: branchScope, status: 'overdue', ...tenantScope },
      }),
      this.prisma.branch.findFirst({
        where: { id: branchIds[0], organization: { tenantId: req.user.tenantId } },
        select: { currency: true, defaultLanguage: true },
      }),
    ]);

    const attendanceRecords = attendance.reduce((sum, item) => sum + item._count._all, 0);
    const presentRecords = attendance
      .filter((item) => ['present', 'late'].includes(item.status.toLowerCase()))
      .reduce((sum, item) => sum + item._count._all, 0);
    const attendanceRate = attendanceRecords ? Math.round((presentRecords / attendanceRecords) * 1000) / 10 : null;
    const outstandingAmount = Math.max(
      0,
      Number(invoiceTotals._sum.totalAmount ?? 0) - Number(invoiceTotals._sum.paidAmount ?? 0),
    );
    const metrics: SchoolMetrics = {
      activeStudents,
      attendanceRecords,
      attendanceRate,
      outstandingAmount: Math.round(outstandingAmount * 100) / 100,
      overdueInvoices,
      currency: branch?.currency ?? 'SAR',
    };

    const language = req.user ? (branch?.defaultLanguage === 'en' ? 'en' : 'ar') : 'ar';
    const fallback = this.buildRuleBasedInsights(metrics, language);
    const generated = await this.generateWithConfiguredModel(metrics, language, fallback);
    return {
      success: true,
      data: {
        generatedAt: new Date().toISOString(),
        periodDays: 30,
        scope: { branchIds, tenantScoped: true },
        metrics,
        insights: generated.insights,
        engine: generated.engine,
        disclaimer: language === 'ar'
          ? 'هذه مؤشرات تشغيلية مساعدة وليست قرارات آلية. راجع البيانات والسياق قبل اتخاذ أي إجراء.'
          : 'These are decision-support signals, not automated decisions. Review source data and context before acting.',
      },
      correlationId: req.correlationId,
    };
  }

  private buildRuleBasedInsights(metrics: SchoolMetrics, language: 'ar' | 'en'): Insight[] {
    const insights: Insight[] = [];
    if (metrics.attendanceRate !== null && metrics.attendanceRate < 90) {
      insights.push(language === 'ar'
        ? { id: 'attendance-risk', severity: metrics.attendanceRate < 80 ? 'critical' : 'warning', title: 'مؤشر الحضور يحتاج متابعة', summary: `بلغ الحضور ${metrics.attendanceRate}% خلال آخر 30 يوماً.`, recommendation: 'حلّل الغياب حسب الصف والشعبة، ثم نسّق متابعة مبكرة مع أولياء الأمور.' }
        : { id: 'attendance-risk', severity: metrics.attendanceRate < 80 ? 'critical' : 'warning', title: 'Attendance needs attention', summary: `Attendance was ${metrics.attendanceRate}% over the last 30 days.`, recommendation: 'Review absence by grade and section, then coordinate early family outreach.' });
    }
    if (metrics.overdueInvoices > 0 || metrics.outstandingAmount > 0) {
      insights.push(language === 'ar'
        ? { id: 'finance-follow-up', severity: metrics.overdueInvoices > 0 ? 'warning' : 'info', title: 'متابعة الذمم المالية', summary: `هناك ${metrics.overdueInvoices} فاتورة متأخرة ورصيد مستحق قدره ${metrics.outstandingAmount.toLocaleString()} ${metrics.currency}.`, recommendation: 'راجع أعمار الذمم وخطط التواصل، مع مراعاة ترتيبات السداد والاستثناءات المعتمدة.' }
        : { id: 'finance-follow-up', severity: metrics.overdueInvoices > 0 ? 'warning' : 'info', title: 'Receivables follow-up', summary: `${metrics.overdueInvoices} overdue invoices and ${metrics.outstandingAmount.toLocaleString()} ${metrics.currency} outstanding.`, recommendation: 'Review receivables aging and plan outreach while respecting approved payment arrangements.' });
    }
    if (insights.length === 0) {
      insights.push(language === 'ar'
        ? { id: 'healthy-operations', severity: 'info', title: 'المؤشرات ضمن النطاق', summary: 'لم ترصد القواعد الحالية مؤشرات تستدعي تنبيهاً فورياً.', recommendation: 'استمر في المراجعة الدورية، وقارن المؤشرات بالفترة السابقة قبل اعتماد أي استنتاج.' }
        : { id: 'healthy-operations', severity: 'info', title: 'Signals are within range', summary: 'The current rules found no immediate alert signals.', recommendation: 'Continue routine reviews and compare with the previous period before drawing conclusions.' });
    }
    return insights;
  }

  private async generateWithConfiguredModel(
    metrics: SchoolMetrics,
    language: 'ar' | 'en',
    fallback: Insight[],
  ): Promise<{ insights: Insight[]; engine: 'configured-model' | 'rules-fallback' }> {
    const apiKey = process.env.AI_API_KEY;
    if (!apiKey) return { insights: fallback, engine: 'rules-fallback' };

    const endpoint = process.env.AI_BASE_URL || 'https://api.openai.com/v1/chat/completions';
    const model = process.env.AI_MODEL || 'gpt-4o-mini';
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: `You are a cautious school operations analyst. Return JSON only: {"insights":[{"id":"...","severity":"info|warning|critical","title":"...","summary":"...","recommendation":"..."}]}. Use language ${language}. Use only supplied aggregate metrics. Never infer individual student facts, invent causes, or recommend punitive action. Max 4 concise insights.` },
            { role: 'user', content: JSON.stringify(metrics) },
          ],
        }),
      });
      if (!response.ok) return { insights: fallback, engine: 'rules-fallback' };
      const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
      const content = payload.choices?.[0]?.message?.content;
      if (!content) return { insights: fallback, engine: 'rules-fallback' };
      const parsed = JSON.parse(content) as { insights?: unknown };
      if (!Array.isArray(parsed.insights) || parsed.insights.length === 0) return { insights: fallback, engine: 'rules-fallback' };
      const safe = parsed.insights.slice(0, 4).filter((item): item is Insight => {
        if (!item || typeof item !== 'object') return false;
        const value = item as Record<string, unknown>;
        return typeof value.id === 'string'
          && ['info', 'warning', 'critical'].includes(String(value.severity))
          && typeof value.title === 'string' && typeof value.summary === 'string'
          && typeof value.recommendation === 'string'
          && value.title.length <= 160 && value.summary.length <= 500 && value.recommendation.length <= 500;
      });
      return safe.length ? { insights: safe, engine: 'configured-model' } : { insights: fallback, engine: 'rules-fallback' };
    } catch {
      return { insights: fallback, engine: 'rules-fallback' };
    }
  }
}
