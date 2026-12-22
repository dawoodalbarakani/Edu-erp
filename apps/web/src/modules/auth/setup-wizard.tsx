import * as React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarRange,
  Check,
  CheckCircle2,
  Coins,
  Eye,
  EyeOff,
  GitBranch,
  Globe,
  ShieldCheck,
} from 'lucide-react';
import type { BootstrapSetupPayload, SetupCurrencyInput } from '@manara/contracts';
import {
  ERP_TIMEZONE_PRESETS,
  ERP_WORK_WEEK_PRESETS,
  SUPPORTED_ERP_CURRENCIES,
  evaluatePasswordStrength,
  generateMonthlyFinancialPeriods,
  validateEmailAddress,
  validateFiscalYearRange,
  validateSetupCode,
} from '@manara/domain';
import { Button, Input, Label, NativeSelect, Switch } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import { PasswordStrengthMeter } from './password-strength-meter';

type StepIndex = 0 | 1 | 2 | 3 | 4;

interface CurrencyRowState extends SetupCurrencyInput {
  enabled: boolean;
}

export function SetupWizard({
  ar,
  busy,
  serverError,
  onClearError,
  onComplete,
}: {
  ar: boolean;
  busy: boolean;
  serverError: string | null;
  onClearError: () => void;
  onComplete: (payload: BootstrapSetupPayload) => Promise<void>;
}) {
  const currentYear = new Date().getFullYear();

  const [step, setStep] = React.useState<StepIndex>(0);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [showPassword, setShowPassword] = React.useState(false);

  // Step 1: Administrator
  const [displayName, setDisplayName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');

  // Step 2: Organization
  const [orgCode, setOrgCode] = React.useState('MNR-HQ');
  const [orgNameEn, setOrgNameEn] = React.useState('Manara Educational Group');
  const [orgNameAr, setOrgNameAr] = React.useState('مجموعة منارة التعليمية');
  const [orgTaxNumber, setOrgTaxNumber] = React.useState('');
  const [orgEmail, setOrgEmail] = React.useState('');
  const [orgPhone, setOrgPhone] = React.useState('');
  const [orgWebsite, setOrgWebsite] = React.useState('');
  const [calendarType, setCalendarType] = React.useState<'gregorian' | 'hijri'>('gregorian');
  const [workWeekId, setWorkWeekId] = React.useState('sun-thu');

  // Step 3: Main Branch
  const [branchCode, setBranchCode] = React.useState('BR-MAIN');
  const [branchNameEn, setBranchNameEn] = React.useState('Riyadh Main Campus');
  const [branchNameAr, setBranchNameAr] = React.useState('الفرع الرئيسي — الرياض');
  const [branchCityEn, setBranchCityEn] = React.useState('Riyadh');
  const [branchCityAr, setBranchCityAr] = React.useState('الرياض');
  const [branchAddress, setBranchAddress] = React.useState('');
  const [branchPhone, setBranchPhone] = React.useState('');
  const [branchCapacity, setBranchCapacity] = React.useState('800');

  // Step 4: Currencies & Languages
  const [defaultCurrency, setDefaultCurrency] = React.useState('SAR');
  const [currencies, setCurrencies] = React.useState<CurrencyRowState[]>(() =>
    SUPPORTED_ERP_CURRENCIES.map((preset) => ({
      code: preset.code,
      nameEn: preset.nameEn,
      nameAr: preset.nameAr,
      symbol: preset.symbol,
      subUnit: preset.subUnit,
      rate: preset.defaultRate,
      isLocal: preset.code === 'SAR',
      enabled: preset.code === 'SAR' || preset.code === 'USD',
    }))
  );
  const [enableArabic, setEnableArabic] = React.useState(true);
  const [enableEnglish, setEnableEnglish] = React.useState(true);
  const [defaultLanguage, setDefaultLanguage] = React.useState<'ar' | 'en'>(ar ? 'ar' : 'en');
  const [timezone, setTimezone] = React.useState('Asia/Riyadh');

  // Step 5: Financial Year
  const [fyCode, setFyCode] = React.useState(`FY-${currentYear}`);
  const [fyStartDate, setFyStartDate] = React.useState(`${currentYear}-01-01`);
  const [fyEndDate, setFyEndDate] = React.useState(`${currentYear}-12-31`);

  const steps = React.useMemo(
    () => [
      { id: 0 as StepIndex, icon: ShieldCheck, label: ar ? 'المسؤول' : 'Admin' },
      { id: 1 as StepIndex, icon: Building2, label: ar ? 'المؤسسة' : 'Organization' },
      { id: 2 as StepIndex, icon: GitBranch, label: ar ? 'الفرع' : 'Branch' },
      { id: 3 as StepIndex, icon: Coins, label: ar ? 'العملات' : 'Locale' },
      { id: 4 as StepIndex, icon: CalendarRange, label: ar ? 'السنة' : 'Fiscal' },
    ],
    [ar]
  );

  const generatedPeriods = React.useMemo(
    () => generateMonthlyFinancialPeriods(fyStartDate, fyEndDate),
    [fyStartDate, fyEndDate]
  );

  const NextIcon = ar ? ArrowLeft : ArrowRight;
  const BackIcon = ar ? ArrowRight : ArrowLeft;
  const displayedError = localError || serverError;

  const setBaseCurrency = (code: string) => {
    setDefaultCurrency(code);
    setCurrencies((prev) =>
      prev.map((c) => ({
        ...c,
        enabled: c.code === code ? true : c.enabled,
        isLocal: c.code === code,
        rate: c.code === code ? 1 : c.rate,
      }))
    );
  };

  const toggleCurrency = (code: string, enabled: boolean) => {
    if (code === defaultCurrency && !enabled) return;
    setCurrencies((prev) => prev.map((c) => (c.code === code ? { ...c, enabled } : c)));
  };

  const updateCurrencyRate = (code: string, raw: string) => {
    const parsed = Number(raw);
    setCurrencies((prev) =>
      prev.map((c) => (c.code === code ? { ...c, rate: Number.isFinite(parsed) ? parsed : c.rate } : c))
    );
  };

  const validateCurrentStep = (target: StepIndex): boolean => {
    setLocalError(null);
    onClearError();

    if (target === 0) {
      if (displayName.trim().length < 2) {
        setLocalError(ar ? 'يرجى إدخال الاسم الكامل للمسؤول.' : 'Please enter the administrator full name.');
        return false;
      }
      if (!validateEmailAddress(email)) {
        setLocalError(ar ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.');
        return false;
      }
      if (!evaluatePasswordStrength(password).meetsEnterprisePolicy) {
        setLocalError(
          ar
            ? 'يجب أن تتكون كلمة المرور من 12 حرفاً على الأقل وتشمل أحرفاً كبيرة وصغيرة وأرقاماً.'
            : 'Password must be at least 12 characters and include uppercase, lowercase, and numbers.'
        );
        return false;
      }
      if (password !== confirmPassword) {
        setLocalError(ar ? 'تأكيد كلمة المرور غير مطابق.' : 'Password confirmation does not match.');
        return false;
      }
    }

    if (target === 1) {
      if (!validateSetupCode(orgCode)) {
        setLocalError(
          ar
            ? 'رمز المؤسسة يجب أن يتكون من 2 إلى 32 حرفاً إنجليزياً أو رقماً.'
            : 'Organization code must be 2–32 letters, numbers, hyphens, or underscores.'
        );
        return false;
      }
      if (orgNameEn.trim().length < 2 || orgNameAr.trim().length < 2) {
        setLocalError(
          ar
            ? 'يرجى إدخال اسم المؤسسة بالعربية والإنجليزية.'
            : 'Please enter the organization name in both English and Arabic.'
        );
        return false;
      }
      if (orgEmail.trim() && !validateEmailAddress(orgEmail)) {
        setLocalError(ar ? 'بريد المؤسسة غير صحيح.' : 'Please enter a valid organization email.');
        return false;
      }
    }

    if (target === 2) {
      if (!validateSetupCode(branchCode)) {
        setLocalError(
          ar
            ? 'رمز الفرع يجب أن يتكون من 2 إلى 32 حرفاً إنجليزياً أو رقماً.'
            : 'Branch code must be 2–32 letters, numbers, hyphens, or underscores.'
        );
        return false;
      }
      if (branchNameEn.trim().length < 2 || branchNameAr.trim().length < 2) {
        setLocalError(
          ar
            ? 'يرجى إدخال اسم الفرع الرئيسي بالعربية والإنجليزية.'
            : 'Please enter the main branch name in both English and Arabic.'
        );
        return false;
      }
      if (!branchCityEn.trim() || !branchCityAr.trim()) {
        setLocalError(
          ar
            ? 'يرجى إدخال المدينة بالعربية والإنجليزية.'
            : 'Please enter the city in both English and Arabic.'
        );
        return false;
      }
    }

    if (target === 3) {
      if (!enableArabic && !enableEnglish) {
        setLocalError(ar ? 'يجب تفعيل لغة واحدة على الأقل.' : 'At least one language must remain enabled.');
        return false;
      }
      const activeCurrencies = currencies.filter((c) => c.enabled);
      if (activeCurrencies.length === 0) {
        setLocalError(ar ? 'يجب اختيار عملة واحدة على الأقل.' : 'Select at least one active currency.');
        return false;
      }
      if (activeCurrencies.some((c) => !Number.isFinite(c.rate) || c.rate <= 0)) {
        setLocalError(ar ? 'يجب أن يكون سعر الصرف رقماً أكبر من صفر.' : 'Exchange rates must be greater than zero.');
        return false;
      }
    }

    if (target === 4) {
      if (!validateSetupCode(fyCode)) {
        setLocalError(
          ar
            ? 'رمز السنة المالية يجب أن يكون بصيغة مثل FY-2026.'
            : 'Financial year code must be 2–32 alphanumeric characters (e.g. FY-2026).'
        );
        return false;
      }
      if (!validateFiscalYearRange(fyStartDate, fyEndDate)) {
        setLocalError(
          ar
            ? 'تاريخ بداية السنة المالية يجب أن يسبق تاريخ النهاية.'
            : 'Financial year start date must be earlier than end date.'
        );
        return false;
      }
    }

    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep(step)) return;
    setStep((prev) => (prev < 4 ? ((prev + 1) as StepIndex) : prev));
  };

  const handleBack = () => {
    setLocalError(null);
    onClearError();
    setStep((prev) => (prev > 0 ? ((prev - 1) as StepIndex) : prev));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (step < 4) {
      handleNext();
      return;
    }
    if (!validateCurrentStep(4)) return;

    const workWeek = ERP_WORK_WEEK_PRESETS.find((w) => w.id === workWeekId)?.days ?? [
      'Sun',
      'Mon',
      'Tue',
      'Wed',
      'Thu',
    ];
    const enabledLanguages: Array<'ar' | 'en'> = [];
    if (enableArabic) enabledLanguages.push('ar');
    if (enableEnglish) enabledLanguages.push('en');
    const resolvedDefaultLanguage: 'ar' | 'en' = enabledLanguages.includes(defaultLanguage)
      ? defaultLanguage
      : enabledLanguages[0] || 'ar';

    const payload: BootstrapSetupPayload = {
      displayName: displayName.trim(),
      email: email.trim().toLowerCase(),
      password,
      organization: {
        code: orgCode.trim().toUpperCase(),
        nameEn: orgNameEn.trim(),
        nameAr: orgNameAr.trim(),
        taxNumber: orgTaxNumber.trim(),
        email: orgEmail.trim() || email.trim().toLowerCase(),
        phone: orgPhone.trim(),
        website: orgWebsite.trim(),
        calendarType,
        workWeek,
      },
      mainBranch: {
        code: branchCode.trim().toUpperCase(),
        nameEn: branchNameEn.trim(),
        nameAr: branchNameAr.trim(),
        cityEn: branchCityEn.trim(),
        cityAr: branchCityAr.trim(),
        address: branchAddress.trim(),
        phone: branchPhone.trim(),
        capacity: Math.max(1, Number.parseInt(branchCapacity, 10) || 600),
      },
      currencies: currencies
        .filter((c) => c.enabled)
        .map(({ enabled: _ignored, ...rest }) => ({
          ...rest,
          isLocal: rest.code === defaultCurrency,
          rate: rest.code === defaultCurrency ? 1 : rest.rate,
        })),
      defaultCurrency,
      languages: enabledLanguages,
      defaultLanguage: resolvedDefaultLanguage,
      timezone,
      fiscalYear: {
        code: fyCode.trim().toUpperCase(),
        startDate: fyStartDate,
        endDate: fyEndDate,
      },
    };

    await onComplete(payload);
  };

  const activeCurrenciesCount = currencies.filter((c) => c.enabled).length;

  return (
    <div className="space-y-5" data-testid="erp-setup-wizard">
      {/* Compact 5-step horizontal stepper */}
      <nav aria-label={ar ? 'خطوات إعداد النظام' : 'Setup steps'} className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {steps.map(({ id, icon: Icon, label }) => {
          const isCurrent = step === id;
          const isDone = id < step;
          return (
            <button
              key={id}
              type="button"
              disabled={!isDone}
              onClick={() => isDone && setStep(id)}
              className={cn(
                'flex flex-col items-center gap-1.5 rounded-md border px-1.5 py-2 text-center transition-colors min-h-[54px]',
                isCurrent
                  ? 'border-primary bg-primary/5 text-primary'
                  : isDone
                    ? 'border-border bg-muted/30 text-foreground hover:border-primary/40 cursor-pointer'
                    : 'border-border bg-background text-muted-foreground opacity-70 cursor-default'
              )}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <span className="flex h-5 w-5 items-center justify-center">
                {isDone ? <Check className="h-4 w-4 text-[var(--success)]" /> : <Icon className="h-4 w-4" />}
              </span>
              <span className="text-[11px] font-medium leading-none truncate max-w-full">{label}</span>
            </button>
          );
        })}
      </nav>

      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        {/* Step 1: Administrator Account */}
        {step === 0 ? (
          <div className="space-y-4" data-testid="setup-step-admin">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="bootstrap-name">{ar ? 'الاسم الكامل للمسؤول' : 'Full name'}</Label>
                <Input
                  id="bootstrap-name"
                  autoComplete="name"
                  className="min-h-[44px]"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder={ar ? 'مثال: أحمد العتيبي' : 'e.g. Tariq Al-Mansoor'}
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="bootstrap-email">{ar ? 'البريد الإلكتروني' : 'Email address'}</Label>
                <Input
                  id="bootstrap-email"
                  type="email"
                  dir="ltr"
                  placeholder="admin@manara.edu.sa"
                  className="min-h-[44px] text-start font-mono text-xs"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="bootstrap-password">
                  {ar ? 'كلمة مرور قوية (12 حرفاً على الأقل)' : 'Strong password (at least 12 characters)'}
                </Label>
                <div dir="ltr" className="relative">
                  <Input
                    id="bootstrap-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    className="min-h-[44px] pr-11 text-left"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    minLength={12}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={ar ? 'إظهار أو إخفاء كلمة المرور' : 'Toggle password visibility'}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <PasswordStrengthMeter password={password} language={ar ? 'ar' : 'en'} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="bootstrap-confirm">{ar ? 'تأكيد كلمة المرور' : 'Confirm password'}</Label>
                <Input
                  id="bootstrap-confirm"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  className="min-h-[44px] text-start"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </div>
            </div>
          </div>
        ) : null}

        {/* Step 2: Organization */}
        {step === 1 ? (
          <div className="space-y-4" data-testid="setup-step-organization">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="setup-org-code">{ar ? 'رمز المؤسسة' : 'Organization code'}</Label>
                <Input
                  id="setup-org-code"
                  dir="ltr"
                  className="min-h-[44px] font-mono text-xs uppercase"
                  value={orgCode}
                  onChange={(e) => setOrgCode(e.target.value.toUpperCase())}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-org-tax">{ar ? 'الرقم الضريبي / السجل' : 'Tax / VAT number'}</Label>
                <Input
                  id="setup-org-tax"
                  dir="ltr"
                  className="min-h-[44px] font-mono text-xs tabular-nums"
                  placeholder="310123456700003"
                  value={orgTaxNumber}
                  onChange={(e) => setOrgTaxNumber(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-org-name-en">{ar ? 'الاسم بالإنجليزية' : 'Name (English)'}</Label>
                <Input
                  id="setup-org-name-en"
                  dir="ltr"
                  className="min-h-[44px]"
                  value={orgNameEn}
                  onChange={(e) => setOrgNameEn(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-org-name-ar">{ar ? 'الاسم بالعربية' : 'Name (Arabic)'}</Label>
                <Input
                  id="setup-org-name-ar"
                  dir="rtl"
                  className="min-h-[44px]"
                  value={orgNameAr}
                  onChange={(e) => setOrgNameAr(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-org-email">{ar ? 'البريد الرسمي' : 'Official email'}</Label>
                <Input
                  id="setup-org-email"
                  type="email"
                  dir="ltr"
                  className="min-h-[44px] font-mono text-xs"
                  placeholder="info@manara.edu.sa"
                  value={orgEmail}
                  onChange={(e) => setOrgEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-org-phone">{ar ? 'الهاتف' : 'Phone'}</Label>
                <Input
                  id="setup-org-phone"
                  dir="ltr"
                  className="min-h-[44px] font-mono text-xs tabular-nums"
                  placeholder="+966 11 000 0000"
                  value={orgPhone}
                  onChange={(e) => setOrgPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-org-calendar">{ar ? 'نوع التقويم' : 'Calendar system'}</Label>
                <NativeSelect
                  id="setup-org-calendar"
                  className="min-h-[44px]"
                  value={calendarType}
                  onChange={(e) => setCalendarType(e.target.value === 'hijri' ? 'hijri' : 'gregorian')}
                >
                  <option value="gregorian">{ar ? 'ميلادي (Gregorian)' : 'Gregorian'}</option>
                  <option value="hijri">{ar ? 'هجري (Hijri)' : 'Hijri'}</option>
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-org-workweek">{ar ? 'أسبوع العمل' : 'Work week'}</Label>
                <NativeSelect
                  id="setup-org-workweek"
                  className="min-h-[44px]"
                  value={workWeekId}
                  onChange={(e) => setWorkWeekId(e.target.value)}
                >
                  {ERP_WORK_WEEK_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {ar ? preset.labelAr : preset.labelEn}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="setup-org-website">{ar ? 'الموقع الإلكتروني (اختياري)' : 'Website (optional)'}</Label>
                <Input
                  id="setup-org-website"
                  dir="ltr"
                  className="min-h-[44px] font-mono text-xs"
                  placeholder="https://manara.edu.sa"
                  value={orgWebsite}
                  onChange={(e) => setOrgWebsite(e.target.value)}
                />
              </div>
            </div>
          </div>
        ) : null}

        {/* Step 3: Main Branch */}
        {step === 2 ? (
          <div className="space-y-4" data-testid="setup-step-branch">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="setup-branch-code">{ar ? 'رمز الفرع الرئيسي' : 'Main branch code'}</Label>
                <Input
                  id="setup-branch-code"
                  dir="ltr"
                  className="min-h-[44px] font-mono text-xs uppercase"
                  value={branchCode}
                  onChange={(e) => setBranchCode(e.target.value.toUpperCase())}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-branch-capacity">{ar ? 'الطاقة الاستيعابية' : 'Capacity'}</Label>
                <Input
                  id="setup-branch-capacity"
                  type="number"
                  min={1}
                  dir="ltr"
                  className="min-h-[44px] font-mono text-xs tabular-nums"
                  value={branchCapacity}
                  onChange={(e) => setBranchCapacity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-branch-name-en">{ar ? 'اسم الفرع بالإنجليزية' : 'Branch name (English)'}</Label>
                <Input
                  id="setup-branch-name-en"
                  dir="ltr"
                  className="min-h-[44px]"
                  value={branchNameEn}
                  onChange={(e) => setBranchNameEn(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-branch-name-ar">{ar ? 'اسم الفرع بالعربية' : 'Branch name (Arabic)'}</Label>
                <Input
                  id="setup-branch-name-ar"
                  dir="rtl"
                  className="min-h-[44px]"
                  value={branchNameAr}
                  onChange={(e) => setBranchNameAr(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-branch-city-en">{ar ? 'المدينة بالإنجليزية' : 'City (English)'}</Label>
                <Input
                  id="setup-branch-city-en"
                  dir="ltr"
                  className="min-h-[44px]"
                  value={branchCityEn}
                  onChange={(e) => setBranchCityEn(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-branch-city-ar">{ar ? 'المدينة بالعربية' : 'City (Arabic)'}</Label>
                <Input
                  id="setup-branch-city-ar"
                  dir="rtl"
                  className="min-h-[44px]"
                  value={branchCityAr}
                  onChange={(e) => setBranchCityAr(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-branch-phone">{ar ? 'هاتف الفرع' : 'Branch phone'}</Label>
                <Input
                  id="setup-branch-phone"
                  dir="ltr"
                  className="min-h-[44px] font-mono text-xs tabular-nums"
                  placeholder="+966 11 000 0001"
                  value={branchPhone}
                  onChange={(e) => setBranchPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-branch-address">{ar ? 'العنوان' : 'Address'}</Label>
                <Input
                  id="setup-branch-address"
                  className="min-h-[44px]"
                  placeholder={ar ? 'حي العليا، طريق الملك فهد' : 'Al Olaya District, King Fahd Rd'}
                  value={branchAddress}
                  onChange={(e) => setBranchAddress(e.target.value)}
                />
              </div>
            </div>
          </div>
        ) : null}

        {/* Step 4: Currencies, Languages & Timezone */}
        {step === 3 ? (
          <div className="space-y-4" data-testid="setup-step-locale">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/20 px-3.5 py-2.5 min-h-[48px]">
                <div className="flex items-center gap-2 min-w-0">
                  <Globe className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-xs font-medium text-foreground">{ar ? 'اللغة العربية (RTL)' : 'Arabic (RTL)'}</span>
                </div>
                <Switch
                  checked={enableArabic}
                  onCheckedChange={(checked) => {
                    setEnableArabic(checked);
                    if (!checked && defaultLanguage === 'ar' && enableEnglish) setDefaultLanguage('en');
                  }}
                  aria-label={ar ? 'تفعيل العربية' : 'Enable Arabic'}
                />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/20 px-3.5 py-2.5 min-h-[48px]">
                <div className="flex items-center gap-2 min-w-0">
                  <Globe className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-xs font-medium text-foreground">{ar ? 'اللغة الإنجليزية (LTR)' : 'English (LTR)'}</span>
                </div>
                <Switch
                  checked={enableEnglish}
                  onCheckedChange={(checked) => {
                    setEnableEnglish(checked);
                    if (!checked && defaultLanguage === 'en' && enableArabic) setDefaultLanguage('ar');
                  }}
                  aria-label={ar ? 'تفعيل الإنجليزية' : 'Enable English'}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="setup-default-lang">{ar ? 'اللغة الافتراضية' : 'Default language'}</Label>
                <NativeSelect
                  id="setup-default-lang"
                  className="min-h-[44px]"
                  value={defaultLanguage}
                  onChange={(e) => setDefaultLanguage(e.target.value === 'en' ? 'en' : 'ar')}
                >
                  {enableArabic ? <option value="ar">{ar ? 'العربية' : 'Arabic'}</option> : null}
                  {enableEnglish ? <option value="en">{ar ? 'الإنجليزية' : 'English'}</option> : null}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-timezone">{ar ? 'المنطقة الزمنية' : 'Timezone'}</Label>
                <NativeSelect
                  id="setup-timezone"
                  className="min-h-[44px]"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                >
                  {ERP_TIMEZONE_PRESETS.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {ar ? tz.labelAr : tz.labelEn}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label className="mb-0">{ar ? 'العملات وأسعار الصرف' : 'Currencies & exchange rates'}</Label>
                <span className="text-[11px] text-muted-foreground font-mono tabular-nums">
                  {ar ? `الأساسية: ${defaultCurrency}` : `Base: ${defaultCurrency}`}
                </span>
              </div>
              <div className="divide-y divide-border rounded-md border border-border overflow-y-auto max-h-[240px]">
                {currencies.map((currency) => {
                  const isBase = currency.code === defaultCurrency;
                  return (
                    <div
                      key={currency.code}
                      className={cn(
                        'grid grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_1fr_auto_88px] items-center gap-2.5 px-3 py-2 text-xs',
                        currency.enabled ? 'bg-card' : 'bg-muted/20 opacity-75'
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={currency.enabled}
                        disabled={isBase}
                        onChange={(e) => toggleCurrency(currency.code, e.target.checked)}
                        className="h-4 w-4 accent-primary cursor-pointer"
                        aria-label={currency.code}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-foreground">{currency.code}</span>
                          <span className="text-muted-foreground truncate">
                            {ar ? currency.nameAr : currency.nameEn}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBaseCurrency(currency.code)}
                        className={cn(
                          'hidden sm:inline-flex items-center justify-center rounded border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer',
                          isBase
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {isBase ? (ar ? 'أساسية' : 'Base') : ar ? 'تعيين كأساسية' : 'Set base'}
                      </button>
                      <Input
                        type="number"
                        step="0.0001"
                        min="0.0001"
                        dir="ltr"
                        disabled={!currency.enabled || isBase}
                        value={isBase ? '1' : String(currency.rate)}
                        onChange={(e) => updateCurrencyRate(currency.code, e.target.value)}
                        className="h-8 w-[84px] text-end font-mono text-xs tabular-nums"
                        aria-label={`${currency.code} rate`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {/* Step 5: Financial Year & Review */}
        {step === 4 ? (
          <div className="space-y-4" data-testid="setup-step-fiscal-year">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="setup-fy-code">{ar ? 'رمز السنة المالية' : 'Financial year code'}</Label>
                <Input
                  id="setup-fy-code"
                  dir="ltr"
                  className="min-h-[44px] font-mono text-xs uppercase"
                  value={fyCode}
                  onChange={(e) => setFyCode(e.target.value.toUpperCase())}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-fy-start">{ar ? 'تاريخ البداية' : 'Start date'}</Label>
                <Input
                  id="setup-fy-start"
                  type="date"
                  dir="ltr"
                  className="min-h-[44px] font-mono text-xs tabular-nums"
                  value={fyStartDate}
                  onChange={(e) => setFyStartDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-fy-end">{ar ? 'تاريخ النهاية' : 'End date'}</Label>
                <Input
                  id="setup-fy-end"
                  type="date"
                  dir="ltr"
                  className="min-h-[44px] font-mono text-xs tabular-nums"
                  value={fyEndDate}
                  onChange={(e) => setFyEndDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="rounded-md border border-border bg-muted/20 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">
                {ar ? 'الفترات المحاسبية الشهرية التي سيتم توليدها' : 'Monthly accounting periods to be generated'}
              </span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {generatedPeriods.length}
              </span>
            </div>

            <div className="divide-y divide-border rounded-md border border-border bg-card text-xs">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-muted-foreground">{ar ? 'المسؤول الأول' : 'Administrator'}</span>
                <span className="font-medium text-foreground truncate text-end">
                  {displayName} · <span dir="ltr" className="font-mono text-[11px] text-muted-foreground">{email}</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-muted-foreground">{ar ? 'المؤسسة' : 'Organization'}</span>
                <span className="font-medium text-foreground truncate text-end">
                  {ar ? orgNameAr : orgNameEn} · <span className="font-mono">{orgCode}</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-muted-foreground">{ar ? 'الفرع الرئيسي' : 'Main branch'}</span>
                <span className="font-medium text-foreground truncate text-end">
                  {ar ? branchNameAr : branchNameEn} · <span className="font-mono">{branchCode}</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-muted-foreground">{ar ? 'العملات واللغات' : 'Currencies & languages'}</span>
                <span className="font-medium text-foreground font-mono tabular-nums text-end">
                  {defaultCurrency} ({activeCurrenciesCount}) · {[enableArabic ? 'AR' : '', enableEnglish ? 'EN' : ''].filter(Boolean).join('/')}
                </span>
              </div>
            </div>
          </div>
        ) : null}

        {displayedError ? (
          <p role="alert" className="text-xs text-destructive">
            {displayedError}
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-3 pt-1">
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] px-4"
            onClick={handleBack}
            disabled={step === 0 || busy}
          >
            <BackIcon className="h-4 w-4" />
            <span>{ar ? 'السابق' : 'Back'}</span>
          </Button>

          {step < 4 ? (
            <Button
              key="wizard-next"
              type="button"
              className="min-h-[44px] px-5"
              onClick={(event) => {
                event.preventDefault();
                handleNext();
              }}
              data-testid="setup-next-button"
            >
              <span>{ar ? 'التالي' : 'Next'}</span>
              <NextIcon className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              key="wizard-submit"
              type="submit"
              className="min-h-[44px] px-5"
              disabled={busy}
              data-testid="setup-complete-button"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {busy
                  ? ar
                    ? 'جارٍ تهيئة النظام…'
                    : 'Initializing ERP…'
                  : ar
                    ? 'إنهاء الإعداد وتشغيل النظام'
                    : 'Complete setup'}
              </span>
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
