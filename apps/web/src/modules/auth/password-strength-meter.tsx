import { Check, Circle } from 'lucide-react';
import { evaluatePasswordStrength } from '@manara/domain';
import { cn } from '@/lib/utils';

export function PasswordStrengthMeter({
  password,
  language,
  showChecklist = true,
}: {
  password: string;
  language: 'ar' | 'en';
  showChecklist?: boolean;
}) {
  const ar = language === 'ar';
  const result = evaluatePasswordStrength(password);

  const labelMap = {
    weak: ar ? 'ضعيفة' : 'Weak',
    fair: ar ? 'مقبولة' : 'Fair',
    good: ar ? 'جيدة' : 'Good',
    strong: ar ? 'قوية' : 'Strong',
  } as const;

  const toneMap = {
    weak: 'text-[var(--danger)]',
    fair: 'text-[var(--warning)]',
    good: 'text-primary',
    strong: 'text-[var(--success)]',
  } as const;

  const barToneMap = {
    weak: 'bg-[var(--danger)]',
    fair: 'bg-[var(--warning)]',
    good: 'bg-primary',
    strong: 'bg-[var(--success)]',
  } as const;

  const rules = [
    { ok: result.checks.minLength, label: ar ? '12 حرفاً على الأقل' : 'At least 12 characters' },
    { ok: result.checks.hasUpper, label: ar ? 'حرف كبير (A-Z)' : 'Uppercase letter (A-Z)' },
    { ok: result.checks.hasLower, label: ar ? 'حرف صغير (a-z)' : 'Lowercase letter (a-z)' },
    { ok: result.checks.hasNumber, label: ar ? 'رقم واحد على الأقل (0-9)' : 'At least one number (0-9)' },
    { ok: result.checks.hasSymbol, label: ar ? 'رمز خاص (اختياري موصى به)' : 'Special symbol (recommended)' },
  ];

  return (
    <div className="space-y-2 pt-1" data-testid="password-strength-meter">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{ar ? 'قوة كلمة المرور' : 'Password strength'}</span>
        {password.length > 0 ? (
          <span className={cn('font-medium', toneMap[result.level])}>{labelMap[result.level]}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </div>
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={cn(
              'h-1.5 rounded-sm transition-colors',
              password.length > 0 && result.score >= segment ? barToneMap[result.level] : 'bg-muted'
            )}
          />
        ))}
      </div>
      {showChecklist ? (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-0.5 text-[11px]">
          {rules.map((rule) => (
            <li
              key={rule.label}
              className={cn(
                'flex items-center gap-1.5',
                rule.ok ? 'text-[var(--success)]' : 'text-muted-foreground'
              )}
            >
              {rule.ok ? <Check className="h-3 w-3 shrink-0" /> : <Circle className="h-2.5 w-2.5 shrink-0" />}
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
