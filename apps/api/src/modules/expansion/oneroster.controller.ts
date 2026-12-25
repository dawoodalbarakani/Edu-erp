import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { z } from 'zod';
import { matchesOneRosterFilter, parseOneRosterFilter } from '@manara/domain';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { verifySecret } from './provider-ports';
import {
  buildOneRosterAssessmentScope,
  buildOneRosterBranchScope,
  buildOneRosterEnrollmentScope,
  buildOneRosterGradeScope,
  buildOneRosterStudentScope,
} from './oneroster-tenant-scope';

const TokenRequestSchema = z.object({
  grant_type: z.literal('client_credentials'),
  client_id: z.string().min(4).max(120),
  client_secret: z.string().min(8).max(200),
  scope: z.string().optional(),
});

interface OneRosterClaims {
  sub: string;
  tenantId: string;
  scopes: string[];
  tokenKind: 'oneroster_client';
}

function clampPagination(limitRaw?: string, offsetRaw?: string) {
  const limit = Math.max(1, Math.min(500, Number.parseInt(limitRaw || '100', 10) || 100));
  const offset = Math.max(0, Number.parseInt(offsetRaw || '0', 10) || 0);
  return { limit, offset };
}

@Controller()
export class OneRosterController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService
  ) {}

  @Post('oauth/token')
  async issueClientToken(@Body() body: unknown) {
    const parsed = TokenRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('Invalid OAuth 2.0 client_credentials payload.');
    }
    const client = await this.prisma.integrationApiClient.findUnique({
      where: { clientId: parsed.data.client_id },
    });
    if (!client || client.status !== 'active' || (client.expiresAt && client.expiresAt < new Date())) {
      throw new UnauthorizedException('Invalid or revoked client credentials.');
    }
    if (!verifySecret(parsed.data.client_secret, client.secretHash)) {
      throw new UnauthorizedException('Invalid or revoked client credentials.');
    }
    const requestedScopes = parsed.data.scope
      ? parsed.data.scope.split(/\s+/).filter(Boolean)
      : client.scopes;
    const grantedScopes = requestedScopes.filter((s) => client.scopes.includes(s));
    if (grantedScopes.length === 0) {
      throw new ForbiddenException('Requested scopes are not allowed for this client.');
    }
    const ttlSeconds = Math.max(300, Math.min(7200, Number(process.env.ONEROSTER_TOKEN_TTL_SECONDS) || 3600));
    const accessToken = await this.jwtService.signAsync(
      {
        sub: client.clientId,
        tenantId: client.tenantId,
        scopes: grantedScopes,
        tokenKind: 'oneroster_client',
      } satisfies OneRosterClaims,
      { expiresIn: ttlSeconds }
    );
    await this.prisma.integrationApiClient.update({
      where: { id: client.id },
      data: { lastUsedAt: new Date() },
    });
    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: ttlSeconds,
      scope: grantedScopes.join(' '),
    };
  }

  private async verifyScope(authHeader: string | undefined, requiredScope: string): Promise<OneRosterClaims> {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Bearer token required.');
    }
    try {
      const claims = await this.jwtService.verifyAsync<OneRosterClaims>(authHeader.slice('Bearer '.length).trim());
      if (claims.tokenKind !== 'oneroster_client' || !Array.isArray(claims.scopes) || typeof claims.tenantId !== 'string' || !claims.tenantId) {
        throw new UnauthorizedException('Invalid OneRoster token.');
      }
      if (!claims.scopes.includes(requiredScope)) {
        throw new ForbiddenException(`Missing required scope: ${requiredScope}`);
      }
      return claims;
    } catch (err) {
      if (err instanceof ForbiddenException || err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Expired or invalid OneRoster token.');
    }
  }

  private safeFilter(rawFilter?: string) {
    try {
      return parseOneRosterFilter(rawFilter);
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : 'Invalid filter expression.');
    }
  }

  @Get('ims/oneroster/rostering/v1p2/orgs')
  async getOrgs(
    @Headers('authorization') auth: string | undefined,
    @Query('filter') filter?: string,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string
  ) {
    const claims = await this.verifyScope(auth, 'rostering.read');
    const parsedFilter = this.safeFilter(filter);
    const { limit, offset } = clampPagination(limitRaw, offsetRaw);
    const branches = await this.prisma.branch.findMany({ where: buildOneRosterBranchScope(claims.tenantId), orderBy: { code: 'asc' } });
    const mapped = branches
      .map((b: typeof branches[number]) => ({
        sourcedId: b.id,
        status: b.status === 'active' ? 'active' : 'tobedeleted',
        dateLastModified: new Date().toISOString(),
        name: b.nameEn,
        type: 'school',
        identifier: b.code,
      }))
      .filter((row: Record<string, unknown>) => matchesOneRosterFilter(row, parsedFilter));
    return { orgs: mapped.slice(offset, offset + limit) };
  }

  @Get('ims/oneroster/rostering/v1p2/users')
  async getUsers(
    @Headers('authorization') auth: string | undefined,
    @Query('filter') filter?: string,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string
  ) {
    const claims = await this.verifyScope(auth, 'rostering.read');
    const parsedFilter = this.safeFilter(filter);
    const { limit, offset } = clampPagination(limitRaw, offsetRaw);
    const students = await this.prisma.student.findMany({
      where: buildOneRosterStudentScope(claims.tenantId),
      include: { enrollments: { where: { status: 'enrolled', ...buildOneRosterEnrollmentScope(claims.tenantId) }, include: { section: { select: { gradeLevelId: true } } } } },
      take: 500,
    });
    const mapped = students
      .map((s: typeof students[number]) => ({
        sourcedId: s.id,
        status: s.status === 'active' ? 'active' : 'tobedeleted',
        dateLastModified: s.updatedAt.toISOString(),
        enabledUser: s.status === 'active',
        role: 'student',
        identifier: s.studentNo,
        givenName: s.firstNameEn,
        familyName: s.lastNameEn,
        grades: [...new Set(s.enrollments.map((enrollment) => enrollment.section.gradeLevelId))],
      }))
      .filter((row: Record<string, unknown>) => matchesOneRosterFilter(row, parsedFilter));
    return { users: mapped.slice(offset, offset + limit) };
  }

  @Get('ims/oneroster/rostering/v1p2/classes')
  async getClasses(
    @Headers('authorization') auth: string | undefined,
    @Query('filter') filter?: string,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string
  ) {
    const claims = await this.verifyScope(auth, 'rostering.read');
    const parsedFilter = this.safeFilter(filter);
    const { limit, offset } = clampPagination(limitRaw, offsetRaw);
    const sections = await this.prisma.section.findMany({ where: { branch: buildOneRosterBranchScope(claims.tenantId) }, include: { gradeLevel: true }, take: 500 });
    const mapped = sections
      .map((sec: typeof sections[number]) => ({
        sourcedId: sec.id,
        status: 'active',
        dateLastModified: new Date().toISOString(),
        title: `${sec.gradeLevel.nameEn} - ${sec.code}`,
        classType: 'homeroom',
        school: { sourcedId: sec.branchId, type: 'org' },
      }))
      .filter((row: Record<string, unknown>) => matchesOneRosterFilter(row, parsedFilter));
    return { classes: mapped.slice(offset, offset + limit) };
  }

  @Get('ims/oneroster/rostering/v1p2/enrollments')
  async getEnrollments(
    @Headers('authorization') auth: string | undefined,
    @Query('filter') filter?: string,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string
  ) {
    const claims = await this.verifyScope(auth, 'rostering.read');
    const parsedFilter = this.safeFilter(filter);
    const { limit, offset } = clampPagination(limitRaw, offsetRaw);
    const enrollments = await this.prisma.enrollment.findMany({ where: buildOneRosterEnrollmentScope(claims.tenantId), take: 500 });
    const mapped = enrollments
      .map((enr: typeof enrollments[number]) => ({
        sourcedId: enr.id,
        status: enr.status === 'enrolled' || enr.status === 'active' ? 'active' : 'tobedeleted',
        dateLastModified: enr.enrolledAt.toISOString(),
        role: 'student',
        user: { sourcedId: enr.studentId, type: 'user' },
        class: { sourcedId: enr.sectionId, type: 'class' },
      }))
      .filter((row: Record<string, unknown>) => matchesOneRosterFilter(row, parsedFilter));
    return { enrollments: mapped.slice(offset, offset + limit) };
  }

  @Get('ims/oneroster/gradebook/v1p2/lineItems')
  async getLineItems(
    @Headers('authorization') auth: string | undefined,
    @Query('filter') filter?: string,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string
  ) {
    const claims = await this.verifyScope(auth, 'gradebook.read');
    const parsedFilter = this.safeFilter(filter);
    const { limit, offset } = clampPagination(limitRaw, offsetRaw);
    const assessments = await this.prisma.assessment.findMany({ where: buildOneRosterAssessmentScope(claims.tenantId), include: { examination: true, subject: true }, take: 500 });
    const mapped = assessments
      .map((a: typeof assessments[number]) => ({
        sourcedId: a.id,
        status: 'active',
        dateLastModified: new Date().toISOString(),
        title: `${a.examination.code} - ${a.subject.nameEn}`,
        resultValueMin: 0,
        resultValueMax: Number(a.maxScore),
      }))
      .filter((row: Record<string, unknown>) => matchesOneRosterFilter(row, parsedFilter));
    return { lineItems: mapped.slice(offset, offset + limit) };
  }

  @Get('ims/oneroster/gradebook/v1p2/results')
  async getResults(
    @Headers('authorization') auth: string | undefined,
    @Query('filter') filter?: string,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string
  ) {
    const claims = await this.verifyScope(auth, 'gradebook.read');
    const parsedFilter = this.safeFilter(filter);
    const { limit, offset } = clampPagination(limitRaw, offsetRaw);
    const grades = await this.prisma.grade.findMany({ where: buildOneRosterGradeScope(claims.tenantId), take: 500 });
    const mapped = grades
      .map((g: typeof grades[number]) => ({
        sourcedId: g.id,
        status: 'active',
        dateLastModified: g.updatedAt.toISOString(),
        lineItem: { sourcedId: g.assessmentId, type: 'lineItem' },
        student: { sourcedId: g.studentId, type: 'user' },
        score: Number(g.totalScore),
        scoreStatus: 'fully graded',
      }))
      .filter((row: Record<string, unknown>) => matchesOneRosterFilter(row, parsedFilter));
    return { results: mapped.slice(offset, offset + limit) };
  }
}
