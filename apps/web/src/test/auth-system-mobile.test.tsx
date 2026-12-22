import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import i18n from 'i18next';
import { AuthProvider } from '../modules/auth/auth-provider';

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    lng: 'en',
    fallbackLng: 'en',
    resources: { en: { translation: {} }, ar: { translation: {} } },
    interpolation: { escapeValue: false },
  });
}
import { BootstrapPage, ForgotPasswordPage, LoginPage } from '../modules/auth/auth-pages';
import { AccountSecurityDialog } from '../modules/auth/account-security-dialog';
import { AccessDeniedState } from '../modules/auth/permission-gate';
import { ErpProvider } from '../components/erp/store';
import { OperationConfirmProvider } from '../components/erp/operation-confirm-context';
import { CoreProvider } from '../modules/core/hooks/use-core-store';

function renderAuthRoute(ui: React.ReactElement, route = '/login', lang: 'en' | 'ar' = 'en') {
  window.localStorage.setItem('manara_erp_lang', lang);
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[route]}>
        <AuthProvider>{ui}</AuthProvider>
      </MemoryRouter>
    </I18nextProvider>
  );
}

describe('Mobile-first Authentication & Authorization UI', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await act(async () => {
      await i18n.changeLanguage('en');
    });
  });

  it('renders LoginPage in English LTR and toggles password visibility', () => {
    renderAuthRoute(<LoginPage />, '/login', 'en');
    const main = document.querySelector('[data-direction]');
    expect(main).toHaveAttribute('data-direction', 'ltr');
    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();

    const pwInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    expect(pwInput.type).toBe('password');

    fireEvent.click(screen.getByTestId('login-password-toggle'));
    expect(pwInput.type).toBe('text');
  });

  it('renders LoginPage in Arabic RTL with Forgot Password link', async () => {
    await act(async () => {
      await i18n.changeLanguage('ar');
    });
    renderAuthRoute(<LoginPage />, '/login', 'ar');
    const dirRoot = document.querySelector('[data-direction]');
    expect(dirRoot).toHaveAttribute('data-direction', 'rtl');
    expect(screen.getByRole('heading', { name: /تسجيل الدخول/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /نسيت كلمة المرور/i })).toHaveAttribute('href', '/forgot-password');
  });

  it('renders LoginPage with default financial year, first organization, first branch, and cascading selection', async () => {
    const currentYear = new Date().getFullYear();
    renderAuthRoute(<LoginPage />, '/login', 'en');

    const fySelect = (await screen.findByLabelText(/financial year/i)) as HTMLSelectElement;
    const orgSelect = screen.getByLabelText(/organization/i) as HTMLSelectElement;
    const branchSelect = screen.getByLabelText(/branch/i) as HTMLSelectElement;

    expect(fySelect.value).toBe(`fy-${currentYear}`);
    expect(orgSelect.value).toBe('org-manara-main');
    expect(branchSelect.value).toBe('br-riyadh');

    // Switching organization cascades branch to first branch of selected org
    fireEvent.change(orgSelect, { target: { value: 'org-manara-intl' } });
    expect(branchSelect.value).toBe('br-dammam');
  });

  it('defaults financial year on LoginPage to the last used year saved in localStorage', async () => {
    const prevYear = new Date().getFullYear() - 1;
    window.localStorage.setItem('manara_erp_last_fiscal_year', `FY-${prevYear}`);
    renderAuthRoute(<LoginPage />, '/login', 'en');

    const fySelect = (await screen.findByLabelText(/financial year/i)) as HTMLSelectElement;
    expect(fySelect.value).toBe(`fy-${prevYear}`);
  });

  it('walks through the 5-step ERP Setup Wizard and enforces password confirmation on Step 1', async () => {
    renderAuthRoute(<BootstrapPage />, '/setup', 'en');
    expect(screen.getByTestId('erp-setup-wizard')).toBeInTheDocument();
    expect(screen.getByTestId('password-strength-meter')).toBeInTheDocument();

    // Password mismatch blocks Step 1 -> Step 2
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Admin User' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'admin@manara.edu.sa' } });
    fireEvent.change(screen.getByLabelText(/strong password/i), { target: { value: 'ManaraStrong123!' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'DifferentPass123!' } });
    fireEvent.click(screen.getByTestId('setup-next-button'));
    expect(screen.getByRole('alert')).toHaveTextContent(/does not match/i);

    // Fix confirmation and walk through Organization -> Branch -> Currencies & Languages -> Financial Year
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'ManaraStrong123!' } });
    fireEvent.click(screen.getByTestId('setup-next-button'));
    expect(screen.getByTestId('setup-step-organization')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/organization code/i), { target: { value: 'NOOR-HQ' } });

    fireEvent.click(screen.getByTestId('setup-next-button'));
    expect(screen.getByTestId('setup-step-branch')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/main branch code/i), { target: { value: 'NOOR-RYD' } });

    fireEvent.click(screen.getByTestId('setup-next-button'));
    expect(screen.getByTestId('setup-step-locale')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('setup-next-button'));
    expect(screen.getByTestId('setup-step-fiscal-year')).toBeInTheDocument();
    expect(screen.getByText(/NOOR-HQ/)).toBeInTheDocument();
    expect(screen.getByText(/NOOR-RYD/)).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId('setup-complete-button'));
    });

    const savedRaw = window.localStorage.getItem('manara_erp_initial_setup_v1');
    expect(savedRaw).toBeTruthy();
    expect(savedRaw).toContain('NOOR-HQ');
    expect(savedRaw).toContain('NOOR-RYD');
    expect(savedRaw).not.toContain('ManaraStrong123!');
  });

  it('renders ForgotPasswordPage in both request mode and ?token= reset mode', () => {
    const { unmount } = renderAuthRoute(<ForgotPasswordPage />, '/forgot-password', 'en');
    expect(screen.getByRole('heading', { name: /reset your password/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    unmount();

    renderAuthRoute(<ForgotPasswordPage />, '/forgot-password?token=test-reset-token-123', 'en');
    expect(screen.getByRole('heading', { name: /set a new password/i })).toBeInTheDocument();
    expect(screen.getByTestId('password-strength-meter')).toBeInTheDocument();
  });

  it('renders AccountSecurityDialog with all 5 security tabs', () => {
    window.localStorage.setItem('manara_erp_lang', 'en');
    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/']}>
          <AuthProvider>
            <ErpProvider>
              <OperationConfirmProvider>
                <CoreProvider>
                  <AccountSecurityDialog open={true} onOpenChange={() => {}} />
                </CoreProvider>
              </OperationConfirmProvider>
            </ErpProvider>
          </AuthProvider>
        </MemoryRouter>
      </I18nextProvider>
    );

    expect(screen.getByRole('tab', { name: 'الملف' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'كلمة المرور' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'التحقق الثنائي' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'الأجهزة' })).toBeInTheDocument();
    const permissionsTab = screen.getByRole('tab', { name: 'الصلاحيات' });
    expect(permissionsTab).toBeInTheDocument();
    fireEvent.mouseDown(permissionsTab);
    fireEvent.click(permissionsTab);
    expect(screen.getByText(/وحدة مصرح بها/)).toBeInTheDocument();
  });

  it('renders AccessDeniedState with localized role copy', () => {
    render(<AccessDeniedState language="ar" roleLabel="معلم" />);
    expect(screen.getByTestId('access-denied-state')).toBeInTheDocument();
    expect(screen.getByText(/الوصول مقيّد حسب الدور الوظيفي/)).toBeInTheDocument();
    expect(screen.getByText(/معلم/)).toBeInTheDocument();
  });
});
