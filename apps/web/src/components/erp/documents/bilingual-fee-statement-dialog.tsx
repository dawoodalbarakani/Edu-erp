'use client';

import * as React from 'react';
import { Download, FileText, Printer, QrCode, ShieldCheck, X } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/primitives';
import { Button } from '@/components/ui/primitives';
import type { Invoice, Student } from '@manara/domain';

export interface BilingualFeeStatementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: Student | null;
  invoices: Invoice[];
  currency?: string;
  organizationNameAr?: string;
  organizationNameEn?: string;
  academicYear?: string;
}

export function BilingualFeeStatementDialog({
  open,
  onOpenChange,
  student,
  invoices,
  currency = 'SAR',
  organizationNameAr = 'مجموعة منارة التعليمية',
  organizationNameEn = 'Manara Education Group',
  academicYear = '2026-2027',
}: BilingualFeeStatementDialogProps) {
  if (!student) return null;

  const studentInvoices = invoices.filter((i) => i.studentId === student.id);
  const totalGross = studentInvoices.reduce((sum, i) => sum + i.amount, 0);
  const totalDiscount = studentInvoices.reduce((sum, i) => sum + i.discount, 0);
  const totalNet = Math.max(0, totalGross - totalDiscount);
  const totalPaid = studentInvoices.reduce((sum, i) => sum + i.paidAmount, 0);
  const remainingBalance = Math.max(0, totalNet - totalPaid);

  const statementSerial = `STMT-${academicYear.slice(0, 4)}-${student.studentNo.replace(/\D/g, '') || '101'}`;

  const handlePrint = () => {
    window.print();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="كشف حساب الرسوم المدرسية الرسمي · Official Student Fee Account Statement"
        className="max-w-4xl p-0 overflow-hidden bg-background"
      >
        {/* Modal Toolbar (hidden in print) */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-muted/40 no-print">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-primary">{statementSerial}</span>
            <span className="text-muted-foreground text-xs">·</span>
            <span className="text-xs text-muted-foreground">{academicYear}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={handlePrint} className="cursor-pointer">
              <Printer className="h-3.5 w-3.5" />
              <span>طباعة كشف الحساب (PDF)</span>
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => onOpenChange(false)} className="cursor-pointer">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Official Printable Sheet Area */}
        <div className="p-6 sm:p-8 bg-card text-foreground print:p-0 print:bg-white print:text-black space-y-6">
          {/* 1. Official Header */}
          <div className="border-b-2 border-primary/80 pb-4">
            <div className="flex items-center justify-between gap-4">
              <div className="text-start space-y-0.5">
                <p className="text-xs font-bold text-muted-foreground">المملكة العربية السعودية</p>
                <p className="text-xs text-muted-foreground">الإدارة العامة للمالية والتحصيل</p>
                <p className="text-sm font-bold text-foreground">{organizationNameAr}</p>
                <p className="text-xs text-primary font-medium">الرقم الضريبي: 310482917400003</p>
              </div>

              <div className="flex flex-col items-center text-center">
                <img
                  src="/images/manara-emblem.jpg"
                  alt="Manara Emblem"
                  className="h-16 w-16 rounded-md object-cover border border-border shadow-xs"
                />
                <span className="text-[10px] font-mono text-muted-foreground mt-1">FINANCIAL SERVICES</span>
              </div>

              <div className="text-end space-y-0.5">
                <p className="text-xs font-bold text-muted-foreground" dir="ltr">Kingdom of Saudi Arabia</p>
                <p className="text-xs text-muted-foreground" dir="ltr">General Finance & Billing Directorate</p>
                <p className="text-sm font-bold text-foreground" dir="ltr">{organizationNameEn}</p>
                <p className="text-xs text-primary font-medium" dir="ltr">Tax ID: 310482917400003</p>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border/60 text-center">
              <h2 className="text-base sm:text-lg font-extrabold text-foreground tracking-wide">
                كشف حساب الرسوم الدراسية والمستحقات المالية
              </h2>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mt-0.5" dir="ltr">
                Official Student Tuition & Fee Account Statement
              </p>
            </div>
          </div>

          {/* 2. Demographics Grid */}
          <div className="rounded-md border border-border/80 bg-muted/20 p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-muted-foreground block">اسم الطالب / Student Name:</span>
              <span className="font-bold text-sm text-foreground">{student.nameAr}</span>
              <span className="text-xs text-muted-foreground block" dir="ltr">{student.nameEn}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">الرقم الأكاديمي (Student #):</span>
              <span className="font-mono font-bold text-foreground" dir="ltr">{student.studentNo}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">الصف والقسم (Grade):</span>
              <span className="font-medium text-foreground">{student.gradeLevel} · {student.section}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">هاتف ولي الأمر المعتمد:</span>
              <span className="font-mono text-foreground" dir="ltr">{student.guardianPhone}</span>
            </div>
          </div>

          {/* 3. Invoices & Ledger Table */}
          <div className="rounded-md border border-border overflow-hidden">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-muted-foreground">
                  <th className="px-3 py-2 text-start font-bold">رقم الفاتورة / Ref</th>
                  <th className="px-3 py-2 text-start font-bold">بيان الرسوم / Description</th>
                  <th className="px-2 py-2 text-start font-bold">الفصل / Term</th>
                  <th className="px-2 py-2 text-start font-bold">تاريخ الاستحقاق</th>
                  <th className="px-2 py-2 text-end font-bold">القيمة الأصلية</th>
                  <th className="px-2 py-2 text-end font-bold">الخصم المعتمد</th>
                  <th className="px-2 py-2 text-end font-bold">الصافي</th>
                  <th className="px-2 py-2 text-end font-bold">المدفوع</th>
                  <th className="px-2 py-2 text-end font-bold">المتبقي</th>
                  <th className="px-2 py-2 text-center font-bold">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {studentInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-6 text-center text-muted-foreground">
                      لا توجد فواتير أو مستحقات مسجلة لهذا الطالب حالياً.
                    </td>
                  </tr>
                ) : (
                  studentInvoices.map((inv) => {
                    const net = Math.max(0, inv.amount - inv.discount);
                    const bal = Math.max(0, net - inv.paidAmount);
                    return (
                      <tr key={inv.id} className="hover:bg-muted/20">
                        <td dir="ltr" className="px-3 py-2 font-mono font-medium text-primary text-start">
                          {inv.invoiceNo}
                        </td>
                        <td className="px-3 py-2 font-medium">
                          <div>{inv.category === 'tuition' ? 'رسوم التعليم الأساسية' : inv.category === 'transport' ? 'رسوم النقل المدرسي' : 'رسوم الأنشطة والمختبرات'}</div>
                          <div className="text-[10px] text-muted-foreground">{inv.term}</div>
                        </td>
                        <td className="px-2 py-2 text-start">{inv.term}</td>
                        <td dir="ltr" className="px-2 py-2 text-start font-mono text-muted-foreground">{inv.dueDate}</td>
                        <td dir="ltr" className="px-2 py-2 text-end font-mono tabular-nums">{inv.amount.toLocaleString('en-US')} {currency}</td>
                        <td dir="ltr" className="px-2 py-2 text-end font-mono tabular-nums text-emerald-600">{inv.discount.toLocaleString('en-US')} {currency}</td>
                        <td dir="ltr" className="px-2 py-2 text-end font-mono font-semibold tabular-nums">{net.toLocaleString('en-US')} {currency}</td>
                        <td dir="ltr" className="px-2 py-2 text-end font-mono font-semibold tabular-nums text-primary">{inv.paidAmount.toLocaleString('en-US')} {currency}</td>
                        <td dir="ltr" className="px-2 py-2 text-end font-mono font-bold tabular-nums text-foreground">{bal.toLocaleString('en-US')} {currency}</td>
                        <td className="px-2 py-2 text-center">
                          <span className={inv.status === 'paid' ? 'text-emerald-600 font-bold' : inv.status === 'partial' ? 'text-amber-600 font-semibold' : 'text-rose-600 font-semibold'}>
                            {inv.status === 'paid' ? 'مسددة بالكامل' : inv.status === 'partial' ? 'سداد جزئي' : 'مستحقة'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* 4. Financial Reconciliation Summary */}
          <div className="rounded-md border border-border p-4 bg-muted/10 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="border-e border-border/80 pe-3">
              <span className="text-muted-foreground block">إجمالي الرسوم المفوترة:</span>
              <span className="text-base font-bold font-mono text-foreground" dir="ltr">{totalGross.toLocaleString('en-US')} {currency}</span>
            </div>
            <div className="border-e border-border/80 pe-3">
              <span className="text-muted-foreground block">إجمالي الخصومات (الإخوة/التفوق):</span>
              <span className="text-base font-bold font-mono text-emerald-600" dir="ltr">{totalDiscount.toLocaleString('en-US')} {currency}</span>
            </div>
            <div className="border-e border-border/80 pe-3">
              <span className="text-muted-foreground block">المدفوع فعلياً (سندات قبض):</span>
              <span className="text-base font-extrabold font-mono text-primary" dir="ltr">{totalPaid.toLocaleString('en-US')} {currency}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">صافي الرصيد المتبقي:</span>
              <span className="text-base font-extrabold font-mono text-foreground" dir="ltr">{remainingBalance.toLocaleString('en-US')} {currency}</span>
            </div>
          </div>

          {/* 5. Payment Methods & Signatures */}
          <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-6 text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <div className="p-2 border border-border rounded-md bg-white text-black shrink-0">
                <QrCode className="h-12 w-12" />
              </div>
              <div className="space-y-0.5 text-[11px]">
                <p className="font-semibold text-foreground flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  <span>معتمد من المحاسبة العامة وسداد الإلكتروني</span>
                </p>
                <p>رقم الحساب وسداد: <span className="font-mono font-bold" dir="ltr">SADAD-980021</span></p>
                <p>تاريخ إصدار الكشف: <span className="font-mono" dir="ltr">{new Date().toISOString().slice(0, 10)}</span></p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 text-center w-full sm:w-auto">
              <div>
                <div className="h-8 border-b border-dashed border-border mb-1" />
                <p className="font-medium text-foreground">مدير الشؤون المالية</p>
                <p className="text-[10px]">Chief Financial Officer</p>
              </div>
              <div>
                <div className="h-8 border-b border-dashed border-border mb-1" />
                <p className="font-medium text-foreground">المحاسب القانوني</p>
                <p className="text-[10px]">Certified Accountant</p>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
