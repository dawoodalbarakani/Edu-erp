'use client';

import * as React from 'react';
import {
  ArrowLeftRight,
  Calculator,
  CheckCircle2,
  Coins,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Settings2,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NativeSelect,
  StatusText,
  Switch,
} from '@/components/ui/primitives';
import {
  calculateInvoiceTaxAndDiscount,
  formatCurrency,
  formatNumber,
  validateBalancedVoucher,
  validateCurrencyRateBounds,
} from '@manara/domain';
import { useErp } from '@/components/erp/store';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useSmartSchool } from './use-smart-school-store';

type GlSubSection = 'vouchers' | 'setup' | 'currencies' | 'opening';

export function VouchersAndGlTab() {
  const { language, organization } = useErp();
  const isAr = language === 'ar';
  const { confirmOperation } = useOperationConfirm();
  const {
    state,
    updateGlSetup,
    addCurrency,
    toggleCurrencyActive,
    addAccountGroup,
    addOpeningBalance,
    addVoucher,
    approveVoucher,
    postVoucher,
  } = useSmartSchool();

  const [section, setSection] = React.useState<GlSubSection>('vouchers');

  // Voucher form
  const [vKind, setVKind] = React.useState<'request' | 'voucher'>('request');
  const [vDir, setVDir] = React.useState<'payment' | 'receipt'>('payment');
  const [vMethod, setVMethod] = React.useState<'cash' | 'bank' | 'general'>('bank');
  const [vParty, setVParty] = React.useState('');
  const [vCurrency, setVCurrency] = React.useState('SAR');
  const [vAmount, setVAmount] = React.useState('1500');
  const [vCostCenter, setVCostCenter] = React.useState('CC-RIYADH-HS');
  const [vRef, setVRef] = React.useState('');
  const [vDesc, setVDesc] = React.useState('');
  const [vLineAccount, setVLineAccount] = React.useState('5200');
  const [vLineAmount, setVLineAmount] = React.useState('1500');
  const [vError, setVError] = React.useState<string | null>(null);

  // Currency form
  const [cCode, setCCode] = React.useState('');
  const [cNameAr, setCNameAr] = React.useState('');
  const [cNameEn, setCNameEn] = React.useState('');
  const [cRate, setCRate] = React.useState('3.75');
  const [cMin, setCMin] = React.useState('3.65');
  const [cMax, setCMax] = React.useState('3.85');
  const [cError, setCError] = React.useState<string | null>(null);

  // Account group form
  const [agNameAr, setAgNameAr] = React.useState('');
  const [agCodes, setAgCodes] = React.useState('');

  // Opening balance form
  const [obCode, setObCode] = React.useState('1110');
  const [obNameAr, setObNameAr] = React.useState('');
  const [obDebit, setObDebit] = React.useState('0');
  const [obCredit, setObCredit] = React.useState('0');

  const selectedCur = state.currencies.find((c) => c.code === vCurrency);
  const balanceCheck = validateBalancedVoucher(Number(vAmount) || 0, [{ amount: Number(vLineAmount) || 0 }]);

  const handleAddVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vParty.trim() || !vDesc.trim()) return;
    if (state.glSetup.costCenterMandatory && !vCostCenter.trim()) {
      setVError(isAr ? 'مركز التكلفة إلزامي حسب تهيئة الأستاذ العام.' : 'Cost center is required per GL setup.');
      return;
    }
    const headerAmt = Number(vAmount) || 0;
    const lineAmt = Number(vLineAmount) || 0;
    const check = validateBalancedVoucher(headerAmt, [{ amount: lineAmt }]);
    if (!check.balanced) {
      setVError(
        isAr
          ? `القيد غير متوازن (الفرق: ${check.difference}). يجب تطابق مبلغ السند مع مجموع السطور.`
          : `Voucher is unbalanced (diff: ${check.difference}). Header must match line total.`
      );
      return;
    }
    setVError(null);
    confirmOperation({
      title: isAr ? 'تأكيد تسجيل السند' : 'Confirm Voucher Entry',
      description: isAr
        ? `تسجيل ${vKind === 'request' ? 'طلب سند' : 'سند'} ${vDir === 'payment' ? 'صرف' : 'قبض'} للطرف "${vParty.trim()}" بمبلغ ${formatNumber(headerAmt, language, 2)} ${vCurrency}؟`
        : `Record ${vKind} (${vDir}) for "${vParty.trim()}" amounting to ${formatNumber(headerAmt, language, 2)} ${vCurrency}?`,
      confirmLabel: isAr ? 'تسجيل' : 'Record',
      destructive: false,
      onConfirm: () => {
        const res = addVoucher({
          recordKind: vKind,
          direction: vDir,
          method: vMethod,
          bankChannel: vMethod === 'bank' ? 'transfer' : undefined,
          treasuryAccount: vMethod === 'cash' ? '1100' : '1110',
          partyName: vParty.trim(),
          currency: vCurrency,
          fxRate: selectedCur?.rate ?? 1,
          amount: headerAmt,
          costCenter: vCostCenter.trim(),
          reference: vRef.trim() || 'MANUAL',
          description: vDesc.trim(),
          date: new Date().toISOString().slice(0, 10),
          lines: [
            {
              id: `vl-${Date.now()}`,
              accountCode: vLineAccount.trim() || '5200',
              accountNameAr: vLineAccount.trim() === '1200' ? 'الذمم المدينة للطلاب' : 'حساب تشغيلي',
              costCenter: vCostCenter.trim(),
              amount: lineAmt,
              description: vDesc.trim(),
            },
          ],
        });
        if (res.ok) {
          setVParty('');
          setVRef('');
          setVDesc('');
        }
      },
    });
  };

  const handleAddCurrency = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cCode.trim() || !cNameAr.trim()) return;
    const rate = Number(cRate);
    const minRate = Number(cMin);
    const maxRate = Number(cMax);
    if (!validateCurrencyRateBounds(rate, minRate, maxRate)) {
      setCError(
        isAr
          ? 'سعر الصرف يجب أن يكون أكبر من 0 وضمن النطاق [الحد الأدنى – الحد الأعلى].'
          : 'Rate must be > 0 and within [minRate, maxRate] bounds.'
      );
      return;
    }
    setCError(null);
    const res = addCurrency({
      code: cCode.trim().toUpperCase(),
      nameAr: cNameAr.trim(),
      nameEn: cNameEn.trim() || cNameAr.trim(),
      symbol: cCode.trim().toUpperCase(),
      subUnit: isAr ? 'جزء' : 'Unit',
      isLocal: false,
      rate,
      minRate,
      maxRate,
      active: true,
    });
    if (res.ok) {
      setCCode('');
      setCNameAr('');
      setCNameEn('');
    }
  };

  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agNameAr.trim()) return;
    const codes = agCodes.split(',').map((s) => s.trim()).filter(Boolean);
    addAccountGroup(agNameAr.trim(), agNameAr.trim(), codes.length ? codes : ['1100']);
    setAgNameAr('');
    setAgCodes('');
  };

  const handleAddOpening = (e: React.FormEvent) => {
    e.preventDefault();
    if (!obCode.trim() || !obNameAr.trim()) return;
    addOpeningBalance({
      accountCode: obCode.trim(),
      accountNameAr: obNameAr.trim(),
      currency: organization.currency,
      fxRate: 1,
      localDebit: Number(obDebit) || 0,
      localCredit: Number(obCredit) || 0,
      foreignDebit: 0,
      foreignCredit: 0,
    });
    setObNameAr('');
    setObDebit('0');
    setObCredit('0');
  };

  const totalObDebit = state.openingBalances.reduce((s, r) => s + r.localDebit, 0);
  const totalObCredit = state.openingBalances.reduce((s, r) => s + r.localCredit, 0);

  const subTabs: Array<{ id: GlSubSection; labelAr: string; labelEn: string; icon: React.ReactNode }> = [
    { id: 'vouchers', labelAr: 'طلبات وسندات الصرف والقبض', labelEn: 'Vouchers & Requests', icon: <ArrowLeftRight className="h-3.5 w-3.5" /> },
    { id: 'currencies', labelAr: 'العملات وحدود الصرف', labelEn: 'Currencies & FX Bounds', icon: <Coins className="h-3.5 w-3.5" /> },
    { id: 'setup', labelAr: 'تهيئة الأستاذ العام', labelEn: 'GL Setup & Groups', icon: <Settings2 className="h-3.5 w-3.5" /> },
    { id: 'opening', labelAr: 'الأرصدة الافتتاحية', labelEn: 'Opening Balances', icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-nowrap items-center gap-1 overflow-x-auto border-b border-border pb-1">
        {subTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSection(tab.id)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              section === tab.id
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            {tab.icon}
            <span>{isAr ? tab.labelAr : tab.labelEn}</span>
          </button>
        ))}
      </div>

      {section === 'vouchers' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{isAr ? 'إنشاء طلب سند أو سند صرف / قبض متوازن' : 'Create Balanced Payment / Receipt Voucher'}</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddVoucher} className="space-y-3">
                {vError ? (
                  <p role="alert" className="rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
                    {vError}
                  </p>
                ) : null}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <Label>{isAr ? 'نوع السجل' : 'Record Type'}</Label>
                    <NativeSelect value={vKind} onChange={(e) => setVKind(e.target.value as 'request' | 'voucher')}>
                      <option value="request">{isAr ? 'طلب سند (بلا أثر مالي)' : 'Request (Non-posting)'}</option>
                      <option value="voucher">{isAr ? 'سند مباشر' : 'Direct Voucher'}</option>
                    </NativeSelect>
                  </div>
                  <div>
                    <Label>{isAr ? 'الاتجاه' : 'Direction'}</Label>
                    <NativeSelect value={vDir} onChange={(e) => setVDir(e.target.value as 'payment' | 'receipt')}>
                      <option value="payment">{isAr ? 'صرف (Payment)' : 'Payment'}</option>
                      <option value="receipt">{isAr ? 'قبض (Receipt)' : 'Receipt'}</option>
                    </NativeSelect>
                  </div>
                  <div>
                    <Label>{isAr ? 'الطريقة' : 'Method'}</Label>
                    <NativeSelect value={vMethod} onChange={(e) => setVMethod(e.target.value as 'cash' | 'bank' | 'general')}>
                      <option value="bank">{isAr ? 'بنكي' : 'Bank'}</option>
                      <option value="cash">{isAr ? 'نقدي' : 'Cash'}</option>
                      <option value="general">{isAr ? 'عام' : 'General'}</option>
                    </NativeSelect>
                  </div>
                  <div>
                    <Label>{isAr ? 'العملة' : 'Currency'}</Label>
                    <NativeSelect value={vCurrency} onChange={(e) => setVCurrency(e.target.value)}>
                      {state.currencies.filter((c) => c.active).map((c) => (
                        <option key={c.id} value={c.code}>{c.code} ({formatNumber(c.rate, language, 2)})</option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="sm:col-span-2">
                    <Label>{isAr ? 'الطرف / المستفيد' : 'Party / Payee'}</Label>
                    <Input value={vParty} onChange={(e) => setVParty(e.target.value)} placeholder={isAr ? 'مثال: شركة النقل المدرسي' : 'e.g. Campus Transport Co.'} required />
                  </div>
                  <div>
                    <Label>{isAr ? 'مبلغ السند' : 'Header Amount'}</Label>
                    <Input dir="ltr" type="number" step="0.01" min="1" value={vAmount} onChange={(e) => setVAmount(e.target.value)} required />
                  </div>
                  <div>
                    <Label>{isAr ? 'مبلغ السطر المقابل' : 'Line Amount'}</Label>
                    <Input dir="ltr" type="number" step="0.01" min="1" value={vLineAmount} onChange={(e) => setVLineAmount(e.target.value)} required />
                  </div>
                  <div>
                    <Label>{isAr ? 'حساب الطرف المقابل' : 'Offset Account'}</Label>
                    <Input dir="ltr" value={vLineAccount} onChange={(e) => setVLineAccount(e.target.value)} required />
                  </div>
                  <div>
                    <Label>{isAr ? 'مركز التكلفة' : 'Cost Center'}</Label>
                    <Input dir="ltr" value={vCostCenter} onChange={(e) => setVCostCenter(e.target.value)} />
                  </div>
                  <div>
                    <Label>{isAr ? 'المرجع' : 'Reference'}</Label>
                    <Input dir="ltr" value={vRef} onChange={(e) => setVRef(e.target.value)} placeholder="REF-101" />
                  </div>
                  <div>
                    <Label>{isAr ? 'البيان' : 'Description'}</Label>
                    <Input value={vDesc} onChange={(e) => setVDesc(e.target.value)} placeholder={isAr ? 'وصف السند' : 'Voucher memo'} required />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <StatusText
                    tone={balanceCheck.balanced ? 'success' : 'warning'}
                    label={
                      balanceCheck.balanced
                        ? (isAr ? 'القيد متوازن وجاهز للحفظ' : 'Balanced & ready')
                        : (isAr ? `فرق التوازن: ${balanceCheck.difference}` : `Imbalance: ${balanceCheck.difference}`)
                    }
                  />
                  <Button type="submit" size="sm">
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isAr ? 'حفظ السند' : 'Save Voucher'}</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'رقم السند' : 'No.'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'النوع' : 'Kind'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الطرف والبيان' : 'Party & Memo'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'مركز التكلفة' : 'Cost Center'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'المبلغ' : 'Amount'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'إجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.vouchers.map((v) => (
                  <tr key={v.id}>
                    <td dir="ltr" className="px-4 py-3 font-mono text-xs text-start">{v.voucherNo}</td>
                    <td className="px-4 py-3 text-xs">
                      {v.recordKind === 'request'
                        ? (isAr ? (v.direction === 'payment' ? 'طلب صرف' : 'طلب قبض') : `Request (${v.direction})`)
                        : (isAr ? (v.direction === 'payment' ? 'سند صرف' : 'سند قبض') : `Voucher (${v.direction})`)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{v.partyName}</div>
                      <div className="text-xs text-muted-foreground">{v.description}</div>
                    </td>
                    <td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{v.costCenter || '—'}</td>
                    <td dir="ltr" className="px-4 py-3 text-end tabular-nums font-medium">{formatCurrency(v.amount, v.currency, language)}</td>
                    <td className="px-4 py-3">
                      <StatusText
                        tone={v.status === 'posted' ? 'success' : v.status === 'approved' ? 'primary' : 'neutral'}
                        label={
                          v.status === 'posted'
                            ? (isAr ? 'مرحّل ومقفل' : 'Posted & Locked')
                            : v.status === 'approved'
                            ? (isAr ? 'معتمد' : 'Approved')
                            : (isAr ? 'مسودة' : 'Draft')
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-end">
                      <div className="inline-flex items-center gap-1">
                        {v.status === 'draft' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => confirmOperation({
                              title: isAr ? 'اعتماد السند' : 'Approve Voucher',
                              description: isAr ? `اعتماد السند ${v.voucherNo} قبل الترحيل؟` : `Approve voucher ${v.voucherNo}?`,
                              confirmLabel: isAr ? 'اعتماد' : 'Approve',
                              destructive: false,
                              onConfirm: () => approveVoucher(v.id),
                            })}
                          >
                            {isAr ? 'اعتماد' : 'Approve'}
                          </Button>
                        ) : null}
                        {v.status !== 'posted' ? (
                          <Button
                            size="sm"
                            onClick={() => confirmOperation({
                              title: isAr ? 'ترحيل وإقفال السند' : 'Post & Lock Voucher',
                              description: isAr
                                ? `ترحيل السند ${v.voucherNo} للأستاذ العام سيقفله نهائياً ضد التعديل. هل تريد المتابعة؟`
                                : `Posting ${v.voucherNo} locks it permanently against edits. Continue?`,
                              confirmLabel: isAr ? 'ترحيل وإقفال' : 'Post & Lock',
                              destructive: false,
                              onConfirm: () => { postVoucher(v.id); },
                            })}
                          >
                            {isAr ? 'ترحيل' : 'Post'}
                          </Button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <Lock className="h-3.5 w-3.5" />
                            <span>{isAr ? 'مقفل' : 'Locked'}</span>
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {section === 'currencies' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{isAr ? 'إضافة عملة مع نطاق حماية سعر الصرف' : 'Add Currency with FX Rate Bounds'}</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddCurrency} className="space-y-3">
                {cError ? (
                  <p role="alert" className="rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
                    {cError}
                  </p>
                ) : null}
                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div>
                    <Label>{isAr ? 'الرمز (ISO)' : 'Code'}</Label>
                    <Input dir="ltr" value={cCode} onChange={(e) => setCCode(e.target.value)} placeholder="AED" maxLength={4} required />
                  </div>
                  <div>
                    <Label>{isAr ? 'الاسم (عربي)' : 'Name (AR)'}</Label>
                    <Input value={cNameAr} onChange={(e) => setCNameAr(e.target.value)} placeholder="درهم إماراتي" required />
                  </div>
                  <div>
                    <Label>{isAr ? 'الاسم (إنجليزي)' : 'Name (EN)'}</Label>
                    <Input dir="ltr" value={cNameEn} onChange={(e) => setCNameEn(e.target.value)} placeholder="UAE Dirham" />
                  </div>
                  <div>
                    <Label>{isAr ? 'سعر الصرف' : 'Rate'}</Label>
                    <Input dir="ltr" type="number" step="0.0001" value={cRate} onChange={(e) => setCRate(e.target.value)} required />
                  </div>
                  <div>
                    <Label>{isAr ? 'أدنى حد' : 'Min Rate'}</Label>
                    <Input dir="ltr" type="number" step="0.0001" value={cMin} onChange={(e) => setCMin(e.target.value)} required />
                  </div>
                  <div>
                    <Label>{isAr ? 'أعلى حد' : 'Max Rate'}</Label>
                    <Input dir="ltr" type="number" step="0.0001" value={cMax} onChange={(e) => setCMax(e.target.value)} required />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm"><Plus className="h-3.5 w-3.5" /><span>{isAr ? 'إضافة عملة' : 'Add Currency'}</span></Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الرمز' : 'Code'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'العملة' : 'Currency'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'السعر الحالي' : 'Rate'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'الحد الأدنى – الأعلى' : 'Bounds'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'تبديل' : 'Toggle'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.currencies.map((cur) => (
                  <tr key={cur.id}>
                    <td dir="ltr" className="px-4 py-3 font-mono text-xs text-start">{cur.code}</td>
                    <td className="px-4 py-3 font-medium">
                      {isAr ? cur.nameAr : cur.nameEn}{' '}
                      {cur.isLocal ? <span className="text-xs text-primary">({isAr ? 'محلية' : 'Local'})</span> : null}
                    </td>
                    <td dir="ltr" className="px-4 py-3 text-end tabular-nums">{formatNumber(cur.rate, language, 2)}</td>
                    <td dir="ltr" className="px-4 py-3 text-end tabular-nums text-xs text-muted-foreground">{formatNumber(cur.minRate, language, 2)} – {formatNumber(cur.maxRate, language, 2)}</td>
                    <td className="px-4 py-3">
                      <StatusText tone={cur.active ? 'success' : 'neutral'} label={cur.active ? (isAr ? 'فعالة' : 'Active') : (isAr ? 'موقوفة' : 'Inactive')} />
                    </td>
                    <td className="px-4 py-3 text-end">
                      <Button size="sm" variant="outline" disabled={cur.isLocal} onClick={() => toggleCurrencyActive(cur.id)}>
                        {cur.isLocal ? (isAr ? 'أساسية' : 'Base') : cur.active ? (isAr ? 'إيقاف' : 'Pause') : (isAr ? 'تفعيل' : 'Activate')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {section === 'setup' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{isAr ? 'تهيئة شجرة الحسابات والضريبة والبطاقات' : 'GL Configuration'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>{isAr ? 'مستويات دليل الحسابات' : 'COA Depth'}</Label>
                  <Input
                    dir="ltr"
                    type="number"
                    min={3}
                    max={8}
                    value={state.glSetup.coaDepth}
                    onChange={(e) => updateGlSetup({ coaDepth: Math.max(3, Math.min(8, Number(e.target.value) || 5)) })}
                  />
                </div>
                <div>
                  <Label>{isAr ? 'الخانات العشرية' : 'Decimal Places'}</Label>
                  <Input
                    dir="ltr"
                    type="number"
                    min={0}
                    max={4}
                    value={state.glSetup.decimalPlaces}
                    onChange={(e) => updateGlSetup({ decimalPlaces: Math.max(0, Math.min(4, Number(e.target.value) || 2)) })}
                  />
                </div>
              </div>
              <div>
                <Label>{isAr ? 'الرقم الضريبي للمؤسسة' : 'Entity Tax ID'}</Label>
                <Input dir="ltr" value={state.glSetup.taxId} onChange={(e) => updateGlSetup({ taxId: e.target.value })} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label>{isAr ? 'حساب مقاصة البطاقات' : 'Card Clearing'}</Label>
                  <Input dir="ltr" value={state.glSetup.cardClearingAccount} onChange={(e) => updateGlSetup({ cardClearingAccount: e.target.value })} />
                </div>
                <div>
                  <Label>{isAr ? 'حساب مردود المبيعات' : 'Sales Returns'}</Label>
                  <Input dir="ltr" value={state.glSetup.salesReturnsAccount} onChange={(e) => updateGlSetup({ salesReturnsAccount: e.target.value })} />
                </div>
                <div>
                  <Label>{isAr ? 'حساب رسوم القبول' : 'Admission Fees'}</Label>
                  <Input dir="ltr" value={state.glSetup.admissionFeeAccount} onChange={(e) => updateGlSetup({ admissionFeeAccount: e.target.value })} />
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                <div>
                  <div className="font-medium">{isAr ? 'احتساب الضريبة قبل الخصم' : 'Tax Before Discount'}</div>
                  <div className="text-xs text-muted-foreground">
                    {isAr ? 'عند التفعيل تُحتسب الضريبة على إجمالي الفاتورة قبل طرح الخصومات.' : 'Applies VAT to gross subtotal before subtracting discounts.'}
                  </div>
                </div>
                <Switch checked={state.glSetup.taxBeforeDiscount} onCheckedChange={(checked) => updateGlSetup({ taxBeforeDiscount: checked })} />
              </div>
              <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                <div>
                  <div className="font-medium">{isAr ? 'إلزامية مركز التكلفة في السندات' : 'Mandatory Cost Center'}</div>
                  <div className="text-xs text-muted-foreground">
                    {isAr ? 'يمنع حفظ أي سند صرف أو قبض بدون تحديد مركز تكلفة.' : 'Requires a cost center on every voucher entry.'}
                  </div>
                </div>
                <Switch checked={state.glSetup.costCenterMandatory} onCheckedChange={(checked) => updateGlSetup({ costCenterMandatory: checked })} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{isAr ? 'مجموعات الحسابات وأنواع السندات' : 'Account Groups & Voucher Types'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleAddGroup} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Input value={agNameAr} onChange={(e) => setAgNameAr(e.target.value)} placeholder={isAr ? 'اسم المجموعة' : 'Group name'} required />
                <Input dir="ltr" value={agCodes} onChange={(e) => setAgCodes(e.target.value)} placeholder="1100, 1110" />
                <Button type="submit" size="sm"><Plus className="h-3.5 w-3.5" /><span>{isAr ? 'إضافة مجموعة' : 'Add Group'}</span></Button>
              </form>
              <div className="divide-y divide-border rounded-md border border-border">
                {state.accountGroups.map((g) => (
                  <div key={g.id} className="flex items-center justify-between px-3 py-2 text-xs">
                    <span className="font-medium">{isAr ? g.nameAr : g.nameEn}</span>
                    <span dir="ltr" className="font-mono text-muted-foreground">{g.accountCodes.join(', ')}</span>
                  </div>
                ))}
              </div>
              <div className="divide-y divide-border rounded-md border border-border">
                {state.voucherTypes.map((vt) => (
                  <div key={vt.id} className="flex items-center justify-between px-3 py-2 text-xs">
                    <div>
                      <span dir="ltr" className="font-mono text-primary me-2">{vt.code}</span>
                      <span className="font-medium">{isAr ? vt.nameAr : vt.nameEn}</span>
                    </div>
                    <StatusText tone={vt.hasTransactions ? 'primary' : 'neutral'} label={vt.hasTransactions ? (isAr ? 'مرتبط بحركات' : 'In use') : (isAr ? 'متاح' : 'Available')} />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {section === 'opening' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{isAr ? 'إضافة قيد رصيد افتتاحي' : 'Add Opening Balance Line'}</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddOpening} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
                <div><Label>{isAr ? 'رقم الحساب' : 'Code'}</Label><Input dir="ltr" value={obCode} onChange={(e) => setObCode(e.target.value)} required /></div>
                <div><Label>{isAr ? 'اسم الحساب' : 'Account Name'}</Label><Input value={obNameAr} onChange={(e) => setObNameAr(e.target.value)} required /></div>
                <div><Label>{isAr ? 'مدين محلي' : 'Local Debit'}</Label><Input dir="ltr" type="number" min={0} value={obDebit} onChange={(e) => setObDebit(e.target.value)} /></div>
                <div><Label>{isAr ? 'دائن محلي' : 'Local Credit'}</Label><Input dir="ltr" type="number" min={0} value={obCredit} onChange={(e) => setObCredit(e.target.value)} /></div>
                <Button type="submit" size="sm"><Plus className="h-3.5 w-3.5" /><span>{isAr ? 'إضافة' : 'Add'}</span></Button>
              </form>
            </CardContent>
          </Card>

          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[620px]">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحساب' : 'Code'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الاسم' : 'Account'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'مدين محلي' : 'Debit'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'دائن محلي' : 'Credit'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.openingBalances.map((row) => (
                  <tr key={row.id}>
                    <td dir="ltr" className="px-4 py-2.5 font-mono text-xs text-start">{row.accountCode}</td>
                    <td className="px-4 py-2.5">{row.accountNameAr}</td>
                    <td dir="ltr" className="px-4 py-2.5 text-end tabular-nums">{formatCurrency(row.localDebit, row.currency, language)}</td>
                    <td dir="ltr" className="px-4 py-2.5 text-end tabular-nums">{formatCurrency(row.localCredit, row.currency, language)}</td>
                  </tr>
                ))}
                <tr className="bg-muted/30 font-semibold">
                  <td colSpan={2} className="px-4 py-2.5">
                    {isAr ? 'الإجمالي' : 'Totals'}{' '}
                    <span className="ms-2">
                      <StatusText
                        tone={Math.abs(totalObDebit - totalObCredit) < 0.01 ? 'success' : 'warning'}
                        label={Math.abs(totalObDebit - totalObCredit) < 0.01 ? (isAr ? 'متوازن' : 'Balanced') : (isAr ? 'غير متوازن' : 'Unbalanced')}
                      />
                    </span>
                  </td>
                  <td dir="ltr" className="px-4 py-2.5 text-end tabular-nums">{formatCurrency(totalObDebit, organization.currency, language)}</td>
                  <td dir="ltr" className="px-4 py-2.5 text-end tabular-nums">{formatCurrency(totalObCredit, organization.currency, language)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function TaxDiscountClosingTab() {
  const { language, organization } = useErp();
  const isAr = language === 'ar';
  const { confirmOperation } = useOperationConfirm();
  const {
    state,
    addTaxDefinition,
    addDiscountCode,
    toggleDiscountCode,
    addSalesReturn,
    addBankNotice,
    executeFiscalClosing,
  } = useSmartSchool();

  // Tax calculator preview
  const [calcSubtotal, setCalcSubtotal] = React.useState('10000');
  const [calcDiscountId, setCalcDiscountId] = React.useState(state.discountCodes[0]?.id || '');
  const [calcTaxRate, setCalcTaxRate] = React.useState('15');
  const activeDiscount = state.discountCodes.find((d) => d.id === calcDiscountId && d.active);
  const calcResult = calculateInvoiceTaxAndDiscount({
    subtotal: Number(calcSubtotal) || 0,
    discounts: activeDiscount ? [{ kind: activeDiscount.kind, value: activeDiscount.value }] : [],
    taxRatePct: Number(calcTaxRate) || 0,
    taxBeforeDiscount: state.glSetup.taxBeforeDiscount,
  });

  // Add tax
  const [taxName, setTaxName] = React.useState('');
  const [taxRate, setTaxRate] = React.useState('15');

  // Add discount
  const [dcCode, setDcCode] = React.useState('');
  const [dcName, setDcName] = React.useState('');
  const [dcKind, setDcKind] = React.useState<'percent' | 'fixed'>('percent');
  const [dcVal, setDcVal] = React.useState('10');

  // Sales return
  const [srInv, setSrInv] = React.useState('INV-2026-001');
  const [srStudent, setSrStudent] = React.useState('');
  const [srAmt, setSrAmt] = React.useState('450');
  const [srDesc, setSrDesc] = React.useState('');

  // Bank deposit notice
  const [bnStudent, setBnStudent] = React.useState('');
  const [bnBank, setBnBank] = React.useState('البنك الأهلي السعودي');
  const [bnAmt, setBnAmt] = React.useState('6000');

  // Fiscal closing
  const [closePeriod, setClosePeriod] = React.useState('2026-12');
  const [closeScope, setCloseScope] = React.useState<'monthly' | 'annual'>('monthly');
  const [closeAccount, setCloseAccount] = React.useState('3200');
  const [closeByCurrency, setCloseByCurrency] = React.useState(false);

  const handleClosePeriod = () => {
    confirmOperation({
      title: isAr ? 'تأكيد الإقفال المالي للفترة' : 'Confirm Fiscal Period Closing',
      description: isAr
        ? `هل أنت متأكد من إقفال الفترة (${closePeriod}) بنطاق (${closeScope === 'annual' ? 'سنوي' : 'شهري'}) إلى الحساب ${closeAccount}؟ سيتم ترحيل صافي الأرباح والخسائر.`
        : `Close ${closeScope} period (${closePeriod}) into account ${closeAccount}?`,
      confirmLabel: isAr ? 'تنفيذ الإقفال' : 'Execute Closing',
      destructive: true,
      onConfirm: () => {
        executeFiscalClosing({
          periodLabel: closePeriod,
          scope: closeScope,
          closingAccountCode: closeAccount,
          byCurrency: closeByCurrency,
          netProfitOrLoss: 142500,
        });
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Live Tax & Discount Calculator honoring GL Setup */}
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <CardTitle className="text-sm inline-flex items-center gap-2">
            <Calculator className="h-4 w-4 text-primary" />
            <span>{isAr ? 'حاسبة الضريبة والخصومات المباشرة' : 'Live Tax & Discount Calculator'}</span>
          </CardTitle>
          <StatusText
            tone="primary"
            label={state.glSetup.taxBeforeDiscount ? (isAr ? 'الضريبة قبل الخصم' : 'Tax before discount') : (isAr ? 'الضريبة بعد الخصم' : 'Tax after discount')}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label>{isAr ? 'الإجمالي قبل الخصم' : 'Subtotal'}</Label>
              <Input dir="ltr" type="number" min={0} value={calcSubtotal} onChange={(e) => setCalcSubtotal(e.target.value)} />
            </div>
            <div>
              <Label>{isAr ? 'كود الخصم' : 'Discount Code'}</Label>
              <NativeSelect value={calcDiscountId} onChange={(e) => setCalcDiscountId(e.target.value)}>
                <option value="">{isAr ? 'بدون خصم' : 'No discount'}</option>
                {state.discountCodes.filter((d) => d.active).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {isAr ? d.nameAr : d.nameEn}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div>
              <Label>{isAr ? 'نسبة الضريبة (%)' : 'VAT Rate (%)'}</Label>
              <Input dir="ltr" type="number" min={0} max={100} value={calcTaxRate} onChange={(e) => setCalcTaxRate(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 rounded-md border border-border bg-muted/30 p-3 text-xs tabular-nums">
            <div><div className="text-muted-foreground">{isAr ? 'المبلغ الأساسي' : 'Subtotal'}</div><div dir="ltr" className="font-semibold text-start mt-0.5">{formatCurrency(calcResult.subtotal, organization.currency, language)}</div></div>
            <div><div className="text-muted-foreground">{isAr ? 'الخصم' : 'Discount'}</div><div dir="ltr" className="font-semibold text-[var(--warning)] text-start mt-0.5">-{formatCurrency(calcResult.discountTotal, organization.currency, language)}</div></div>
            <div><div className="text-muted-foreground">{isAr ? 'الوعاء الضريبي' : 'Taxable Base'}</div><div dir="ltr" className="font-semibold text-start mt-0.5">{formatCurrency(calcResult.taxableBase, organization.currency, language)}</div></div>
            <div><div className="text-muted-foreground">{isAr ? 'الضريبة' : 'Tax'}</div><div dir="ltr" className="font-semibold text-start mt-0.5">{formatCurrency(calcResult.taxAmount, organization.currency, language)}</div></div>
            <div><div className="text-muted-foreground">{isAr ? 'الصافي النهائي' : 'Net Total'}</div><div dir="ltr" className="font-semibold text-primary text-start mt-0.5">{formatCurrency(calcResult.netTotal, organization.currency, language)}</div></div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Taxes */}
        <Card>
          <CardHeader><CardTitle className="text-sm">{isAr ? 'الضرائب والجهات الضريبية' : 'Tax Definitions'}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!taxName.trim()) return;
                addTaxDefinition({
                  nameAr: taxName.trim(),
                  nameEn: taxName.trim(),
                  authorityNameAr: 'هيئة الزكاة والضريبة والجمارك',
                  liabilityAccount: '2200',
                  defaultRatePct: Number(taxRate) || 0,
                  exempt: (Number(taxRate) || 0) === 0,
                });
                setTaxName('');
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              <Input value={taxName} onChange={(e) => setTaxName(e.target.value)} placeholder={isAr ? 'اسم الضريبة' : 'Tax name'} required />
              <Input dir="ltr" type="number" min={0} max={100} value={taxRate} onChange={(e) => setTaxRate(e.target.value)} placeholder="%" />
              <Button type="submit" size="sm"><Plus className="h-3.5 w-3.5" /><span>{isAr ? 'إضافة' : 'Add'}</span></Button>
            </form>
            <div className="divide-y divide-border rounded-md border border-border">
              {state.taxes.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <div className="font-medium">{isAr ? tx.nameAr : tx.nameEn}</div>
                    <div className="text-muted-foreground">{tx.authorityNameAr}</div>
                  </div>
                  <StatusText tone={tx.exempt ? 'neutral' : 'primary'} label={tx.exempt ? (isAr ? 'معفى' : 'Exempt') : `${formatNumber(tx.defaultRatePct, language)}%`} />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Discount Codes */}
        <Card>
          <CardHeader><CardTitle className="text-sm">{isAr ? 'أكواد الخصومات' : 'Discount Codes'}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!dcCode.trim() || !dcName.trim()) return;
                addDiscountCode({ code: dcCode.trim(), nameAr: dcName.trim(), nameEn: dcName.trim(), kind: dcKind, value: Number(dcVal) || 0, active: true });
                setDcCode('');
                setDcName('');
              }}
              className="grid grid-cols-2 sm:grid-cols-4 gap-2"
            >
              <Input dir="ltr" value={dcCode} onChange={(e) => setDcCode(e.target.value)} placeholder="CODE" required />
              <Input value={dcName} onChange={(e) => setDcName(e.target.value)} placeholder={isAr ? 'الوصف' : 'Label'} required />
              <NativeSelect value={dcKind} onChange={(e) => setDcKind(e.target.value as 'percent' | 'fixed')}>
                <option value="percent">%</option>
                <option value="fixed">{organization.currency}</option>
              </NativeSelect>
              <div className="flex gap-1">
                <Input dir="ltr" type="number" min={0} value={dcVal} onChange={(e) => setDcVal(e.target.value)} className="w-full" />
                <Button type="submit" size="icon" className="shrink-0" aria-label={isAr ? 'إضافة كود خصم' : 'Add discount'}><Plus className="h-3.5 w-3.5" /></Button>
              </div>
            </form>
            <div className="divide-y divide-border rounded-md border border-border">
              {state.discountCodes.map((dc) => (
                <div key={dc.id} className="flex items-center justify-between px-3 py-2 text-xs gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span dir="ltr" className="font-mono text-primary shrink-0">{dc.code}</span>
                    <span className="font-medium truncate">{isAr ? dc.nameAr : dc.nameEn}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span dir="ltr" className="tabular-nums text-muted-foreground">{dc.kind === 'percent' ? `${dc.value}%` : formatCurrency(dc.value, organization.currency, language)}</span>
                    <Button size="sm" variant="outline" onClick={() => toggleDiscountCode(dc.id)}>
                      {dc.active ? (isAr ? 'تعطيل' : 'Disable') : (isAr ? 'تفعيل' : 'Enable')}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sales Returns & Bank Deposit Notices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-sm inline-flex items-center gap-2"><RotateCcw className="h-4 w-4" /><span>{isAr ? 'مردود المبيعات' : 'Sales Returns'}</span></CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!srStudent.trim()) return;
                addSalesReturn({
                  invoiceNo: srInv,
                  studentNameAr: srStudent.trim(),
                  description: srDesc.trim() || (isAr ? 'استرجاع رسوم' : 'Fee refund'),
                  amount: Number(srAmt) || 0,
                  date: new Date().toISOString().slice(0, 10),
                });
                setSrStudent('');
                setSrDesc('');
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-2"
            >
              <Input dir="ltr" value={srInv} onChange={(e) => setSrInv(e.target.value)} placeholder="INV-2026-001" required />
              <Input value={srStudent} onChange={(e) => setSrStudent(e.target.value)} placeholder={isAr ? 'اسم الطالب' : 'Student name'} required />
              <Input value={srDesc} onChange={(e) => setSrDesc(e.target.value)} placeholder={isAr ? 'سبب الاسترجاع' : 'Reason'} />
              <div className="flex gap-1">
                <Input dir="ltr" type="number" min={1} value={srAmt} onChange={(e) => setSrAmt(e.target.value)} />
                <Button type="submit" size="sm" className="shrink-0">{isAr ? 'تسجيل' : 'Log'}</Button>
              </div>
            </form>
            <div className="divide-y divide-border rounded-md border border-border">
              {state.salesReturns.map((sr) => (
                <div key={sr.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <div className="font-medium"><span dir="ltr" className="font-mono text-muted-foreground me-1.5">{sr.returnNo}</span>{sr.studentNameAr}</div>
                    <div className="text-muted-foreground">{sr.description}</div>
                  </div>
                  <span dir="ltr" className="tabular-nums font-semibold text-[var(--danger)]">-{formatCurrency(sr.amount, organization.currency, language)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle className="text-sm">{isAr ? 'إخطارات الإيداع البنكي' : 'Bank Deposit Notices'}</CardTitle>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              <span>{isAr ? 'طباعة' : 'Print'}</span>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!bnStudent.trim()) return;
                const today = new Date().toISOString().slice(0, 10);
                const validUntil = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
                addBankNotice({ studentNameAr: bnStudent.trim(), gradeLevel: 'Grade 10', bankName: bnBank.trim(), amount: Number(bnAmt) || 0, date: today, validUntil });
                setBnStudent('');
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              <Input value={bnStudent} onChange={(e) => setBnStudent(e.target.value)} placeholder={isAr ? 'اسم الطالب' : 'Student'} required />
              <Input value={bnBank} onChange={(e) => setBnBank(e.target.value)} placeholder={isAr ? 'البنك' : 'Bank'} required />
              <div className="flex gap-1">
                <Input dir="ltr" type="number" min={1} value={bnAmt} onChange={(e) => setBnAmt(e.target.value)} />
                <Button type="submit" size="sm" className="shrink-0">{isAr ? 'إصدار' : 'Issue'}</Button>
              </div>
            </form>
            <div className="divide-y divide-border rounded-md border border-border">
              {state.bankNotices.map((bn) => (
                <div key={bn.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <div className="font-medium"><span dir="ltr" className="font-mono text-primary me-1.5">{bn.noticeNo}</span>{bn.studentNameAr}</div>
                    <div className="text-muted-foreground">{bn.bankName} · <span dir="ltr">{bn.validUntil}</span></div>
                  </div>
                  <span dir="ltr" className="tabular-nums font-semibold">{formatCurrency(bn.amount, organization.currency, language)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Fiscal Period Closing */}
      <Card>
        <CardHeader><CardTitle className="text-sm">{isAr ? 'إقفال الفترات المالية (شهري / سنوي)' : 'Fiscal Period Closing'}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div><Label>{isAr ? 'الفترة' : 'Period'}</Label><Input dir="ltr" value={closePeriod} onChange={(e) => setClosePeriod(e.target.value)} /></div>
            <div>
              <Label>{isAr ? 'نطاق الإقفال' : 'Scope'}</Label>
              <NativeSelect value={closeScope} onChange={(e) => setCloseScope(e.target.value as 'monthly' | 'annual')}>
                <option value="monthly">{isAr ? 'شهري' : 'Monthly'}</option>
                <option value="annual">{isAr ? 'سنوي' : 'Annual'}</option>
              </NativeSelect>
            </div>
            <div><Label>{isAr ? 'حساب الإقفال' : 'Closing Account'}</Label><Input dir="ltr" value={closeAccount} onChange={(e) => setCloseAccount(e.target.value)} /></div>
            <Button type="button" variant="destructive" onClick={handleClosePeriod}>
              <Lock className="h-3.5 w-3.5" />
              <span>{isAr ? 'إقفال الفترة' : 'Close Period'}</span>
            </Button>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <Switch checked={closeByCurrency} onCheckedChange={setCloseByCurrency} />
            <span>{isAr ? 'الإقفال مفصلاً حسب كل عملة' : 'Close separately per currency'}</span>
          </div>
          {state.closingRecords.length > 0 ? (
            <div className="divide-y divide-border rounded-md border border-border">
              {state.closingRecords.map((rec) => (
                <div key={rec.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <span dir="ltr" className="font-mono font-semibold me-2">{rec.periodLabel}</span>
                    <span className="text-muted-foreground">{rec.scope === 'annual' ? (isAr ? 'سنوي' : 'Annual') : (isAr ? 'شهري' : 'Monthly')} · {rec.closingAccountCode}</span>
                  </div>
                  <StatusText tone="success" label={`${isAr ? 'مُقفل' : 'Closed'} (${rec.closedAt})`} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{isAr ? 'لم يتم تنفيذ أي إقفال مالي بعد في هذه الجلسة.' : 'No fiscal closing records executed yet.'}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
