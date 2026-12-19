'use client';

import * as React from 'react';
import { KeyRound, ShieldAlert, ShieldCheck, UserPlus, Users } from 'lucide-react';
import type { SystemRole } from '@manara/domain';
import { ALL_ACTION_KEYS, type ActionPermissionKey, type CoreUserAccount, type UserGroup } from '@manara/core';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  Input,
  Label,
  NativeSelect,
  PageHeader,
  StatusText,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/primitives';
import { DynamicDataTable, DynamicForm, MetricStrip, type DynamicFormField, type DynamicTableColumn } from '@manara/ui';
import { useErp } from '@/components/erp/store';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useCore } from '../hooks/use-core-store';
import { CoreSubnav } from './core-subnav';

const ACTION_LABELS: Record<ActionPermissionKey, { ar: string; en: string }> = {
  view: { ar: 'عرض', en: 'View' },
  create: { ar: 'إنشاء', en: 'Create' },
  update: { ar: 'تعديل', en: 'Edit' },
  delete: { ar: 'حذف', en: 'Delete' },
  approve: { ar: 'اعتماد', en: 'Approve' },
  export: { ar: 'تصدير', en: 'Export' },
  print: { ar: 'طباعة', en: 'Print' },
};

export function IdentityRbacPage() {
  const { language, branches, activeRole, setActiveRole } = useErp();
  const {
    users,
    groups,
    modules,
    roleGrants,
    sessions,
    securityPolicy,
    saveUserAccount,
    saveUserGroup,
    toggleRoleActionPermission,
    toggleGroupActionPermission,
    revokeUserSession,
    updateSecurityPolicy,
  } = useCore();
  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';

  const [selectedRole, setSelectedRole] = React.useState<SystemRole>(activeRole);
  const [selectedGroupId, setSelectedGroupId] = React.useState<string>(groups[0]?.id || '');
  const [userDialogOpen, setUserDialogOpen] = React.useState(false);
  const [groupDialogOpen, setGroupDialogOpen] = React.useState(false);
  const [userForm, setUserForm] = React.useState<Record<string, string | number | boolean>>({
    displayNameEn: '',
    displayNameAr: '',
    email: '',
    primaryRole: 'branch_admin',
    defaultBranchId: branches[0]?.id || 'br-riyadh',
    groupId: groups[0]?.id || 'grp-reg',
    mfaEnabled: true,
    status: 'active',
  });
  const [groupForm, setGroupForm] = React.useState<Record<string, string | number | boolean>>({
    code: '',
    nameEn: '',
    nameAr: '',
    descriptionEn: '',
    descriptionAr: '',
    branchScope: 'all',
  });

  const activeSessionsCount = sessions.filter((s) => s.status === 'active').length;
  const mfaUsersCount = users.filter((u) => u.mfaEnabled).length;

  const userSchema: DynamicFormField[] = React.useMemo(
    () => [
      { name: 'displayNameAr', labelAr: 'الاسم بالعربية', labelEn: 'Name (Arabic)', type: 'text', required: true },
      { name: 'displayNameEn', labelAr: 'الاسم بالإنجليزية', labelEn: 'Name (English)', type: 'text', required: true, dir: 'ltr' },
      { name: 'email', labelAr: 'البريد الإلكتروني', labelEn: 'Work Email', type: 'email', required: true, dir: 'ltr' },
      {
        name: 'primaryRole',
        labelAr: 'الدور الأساسي',
        labelEn: 'Primary Role',
        type: 'select',
        options: roleGrants.map((rg) => ({ value: rg.role, labelAr: rg.labelAr, labelEn: rg.labelEn })),
      },
      {
        name: 'defaultBranchId',
        labelAr: 'الفرع الافتراضي',
        labelEn: 'Default Branch',
        type: 'select',
        options: branches.map((b) => ({ value: b.id, labelAr: b.nameAr, labelEn: b.nameEn })),
      },
      {
        name: 'groupId',
        labelAr: 'المجموعة الأمنية',
        labelEn: 'Security Group',
        type: 'select',
        options: [
          { value: '', labelAr: 'بدون مجموعة', labelEn: 'None' },
          ...groups.map((g) => ({ value: g.id, labelAr: g.nameAr, labelEn: g.nameEn })),
        ],
      },
      { name: 'mfaEnabled', labelAr: 'تفعيل المصادقة الثنائية (MFA)', labelEn: 'Require Two-Factor Auth (MFA)', type: 'switch', colSpan: 2 },
    ],
    [branches, groups, roleGrants]
  );

  const userColumns: DynamicTableColumn<CoreUserAccount>[] = React.useMemo(
    () => [
      {
        id: 'name',
        header: language === 'ar' ? 'المستخدم' : 'User',
        sortable: true,
        accessor: (u) => (language === 'ar' ? u.displayNameAr : u.displayNameEn),
        cell: (u) => (
          <div>
            <div className="font-medium text-foreground">{language === 'ar' ? u.displayNameAr : u.displayNameEn}</div>
            <div dir="ltr" className="text-xs text-muted-foreground font-mono text-start">{u.email}</div>
          </div>
        ),
      },
      {
        id: 'role',
        header: language === 'ar' ? 'الدور الأساسي' : 'Primary Role',
        accessor: (u) => u.primaryRole,
        cell: (u) => {
          const meta = roleGrants.find((r) => r.role === u.primaryRole);
          return <span className="text-xs font-medium">{meta ? (language === 'ar' ? meta.labelAr : meta.labelEn) : u.primaryRole}</span>;
        },
      },
      {
        id: 'groups',
        header: language === 'ar' ? 'المجموعات' : 'Groups',
        accessor: (u) => u.groupIds.join(', '),
        cell: (u) => {
          const names = u.groupIds
            .map((gid) => groups.find((g) => g.id === gid))
            .filter(Boolean)
            .map((g) => (language === 'ar' ? g!.nameAr : g!.nameEn));
          return <span className="text-xs text-muted-foreground">{names.length > 0 ? names.join(' · ') : '—'}</span>;
        },
      },
      {
        id: 'branches',
        header: language === 'ar' ? 'نطاق الفروع' : 'Branch Scope',
        accessor: (u) => u.branchIds.join(', '),
        cell: (u) => (
          <span className="text-xs text-muted-foreground tabular-nums">
            {u.branchIds.length >= branches.length
              ? language === 'ar' ? 'جميع الفروع' : 'All Branches'
              : u.branchIds
                  .map((bid) => branches.find((b) => b.id === bid)?.code || bid)
                  .join(' · ')}
          </span>
        ),
      },
      {
        id: 'mfa',
        header: 'MFA',
        accessor: (u) => (u.mfaEnabled ? 'Enabled' : 'Off'),
        cell: (u) => (
          <StatusText
            tone={u.mfaEnabled ? 'success' : 'warning'}
            label={u.mfaEnabled ? (language === 'ar' ? 'مفعّل' : 'Enabled') : language === 'ar' ? 'معطّل' : 'Off'}
          />
        ),
      },
      {
        id: 'actions',
        header: language === 'ar' ? 'محاكاة الدور' : 'Switch Role',
        cell: (u) => (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveRole(u.primaryRole)}
            disabled={activeRole === u.primaryRole}
          >
            {activeRole === u.primaryRole
              ? language === 'ar' ? 'الدور الحالي' : 'Active'
              : language === 'ar' ? 'تطبيق الدور' : 'Impersonate'}
          </Button>
        ),
      },
    ],
    [activeRole, branches, groups, language, roleGrants, setActiveRole]
  );

  const selectedGrant = roleGrants.find((rg) => rg.role === selectedRole) ?? roleGrants[0];
  const selectedGroup = groups.find((g) => g.id === selectedGroupId) ?? groups[0];

  return (
    <div className="space-y-5">
      <CoreSubnav />
      <PageHeader
        title={language === 'ar' ? 'الهوية والمستخدمون والمجموعات والصلاحيات' : 'Identity, Groups, Sessions & Action RBAC'}
        subtitle={
          language === 'ar'
            ? 'إدارة الحسابات، المجموعات الأمنية، نطاق الفروع، الجلسات النشطة، وصلاحيات الإجراءات الدقيقة'
            : 'Manage user accounts, security groups, multi-branch scopes, live sessions, and granular CRUD/approve permissions'
        }
        actions={
          <Button onClick={() => setUserDialogOpen(true)}>
            <UserPlus className="h-4 w-4" />
            <span>{language === 'ar' ? 'إضافة مستخدم' : 'New User'}</span>
          </Button>
        }
      />

      <MetricStrip
        items={[
          { label: language === 'ar' ? 'حسابات المستخدمين' : 'User Accounts', value: users.length },
          { label: language === 'ar' ? 'المجموعات الأمنية' : 'Security Groups', value: groups.length, tone: 'primary' },
          { label: language === 'ar' ? 'الجلسات النشطة' : 'Active Sessions', value: activeSessionsCount, tone: 'success' },
          { label: language === 'ar' ? 'حسابات MFA مفعّلة' : 'MFA Protected', value: `${mfaUsersCount}/${users.length}` },
        ]}
      />

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">{language === 'ar' ? 'دليل المستخدمين' : 'Users Directory'}</TabsTrigger>
          <TabsTrigger value="role-matrix">{language === 'ar' ? 'صلاحيات الأدوار التفصيلية' : 'Role Action Permissions'}</TabsTrigger>
          <TabsTrigger value="groups">{language === 'ar' ? 'المجموعات الأمنية' : 'Security Groups'}</TabsTrigger>
          <TabsTrigger value="sessions">{language === 'ar' ? 'الجلسات وسياسة الأمان' : 'Sessions & Policy'}</TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <DynamicDataTable
            data={users}
            columns={userColumns}
            language={language}
            searchAccessor={(u) => `${u.displayNameEn} ${u.displayNameAr} ${u.email} ${u.primaryRole}`}
            searchPlaceholder={language === 'ar' ? 'ابحث بالاسم أو البريد أو الدور...' : 'Search by name, email, or role...'}
            exportFilename="manara-users-directory"
          />
        </TabsContent>

        <TabsContent value="role-matrix" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
            <div className="flex items-center gap-3">
              <KeyRound className="h-4 w-4 text-primary shrink-0" />
              <div>
                <div className="text-sm font-medium text-foreground">
                  {language === 'ar' ? 'مصفوفة الصلاحيات على مستوى الوحدة والإجراء' : 'Module × Action Permission Matrix'}
                </div>
                <div className="text-xs text-muted-foreground">
                  {language === 'ar'
                    ? 'تُطبق الصلاحيات فورياً على أزرار الشاشات وحراس الخادم'
                    : 'Action grants enforce UI toolbars, navigation visibility, and NestJS guards'}
                </div>
              </div>
            </div>
            <div className="w-60">
              <NativeSelect
                aria-label={language === 'ar' ? 'اختر الدور' : 'Select Role'}
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as SystemRole)}
              >
                {roleGrants.map((rg) => (
                  <option key={rg.role} value={rg.role}>
                    {language === 'ar' ? rg.labelAr : rg.labelEn}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الوحدة' : 'Module'}</th>
                  {ALL_ACTION_KEYS.map((act) => (
                    <th key={act} className="px-3 py-2.5 text-center font-medium">
                      {language === 'ar' ? ACTION_LABELS[act].ar : ACTION_LABELS[act].en}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {modules.map((mod) => {
                  const granted = new Set(selectedGrant?.permissions[mod.code] ?? []);
                  return (
                    <tr key={mod.code}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{language === 'ar' ? mod.nameAr : mod.nameEn}</div>
                        <div dir="ltr" className="font-mono text-[11px] text-muted-foreground text-start">{mod.code}</div>
                      </td>
                      {ALL_ACTION_KEYS.map((act) => (
                        <td key={act} className="px-3 py-3 text-center">
                          <div className="flex justify-center">
                            <Switch
                              checked={selectedRole === 'super_admin' ? true : granted.has(act)}
                              disabled={selectedRole === 'super_admin'}
                              onCheckedChange={() =>
                                confirmOperation({
                                  title: isAr ? 'تأكيد تعديل صلاحية الدور' : 'Confirm Role Permission Change',
                                  description: isAr
                                    ? `هل تريد تغيير صلاحية "${ACTION_LABELS[act].ar}" للوحدة ${mod.nameAr}؟`
                                    : `Change "${ACTION_LABELS[act].en}" permission on ${mod.nameEn} for role ${selectedRole}?`,
                                  destructive: false,
                                  onConfirm: () => toggleRoleActionPermission(selectedRole, mod.code, act),
                                })
                              }
                              aria-label={`${mod.code} ${act}`}
                            />
                          </div>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="groups" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {groups.map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setSelectedGroupId(grp.id)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    selectedGroup?.id === grp.id
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'border-border bg-card text-foreground hover:bg-muted'
                  }`}
                >
                  {language === 'ar' ? grp.nameAr : grp.nameEn}
                </button>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={() => setGroupDialogOpen(true)}>
              <Users className="h-3.5 w-3.5" />
              <span>{language === 'ar' ? 'إنشاء مجموعة جديدة' : 'Create Security Group'}</span>
            </Button>
          </div>

          {selectedGroup ? (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>{language === 'ar' ? selectedGroup.nameAr : selectedGroup.nameEn}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {language === 'ar' ? selectedGroup.descriptionAr : selectedGroup.descriptionEn}
                    </p>
                  </div>
                  <div dir="ltr" className="font-mono text-xs text-muted-foreground">
                    {selectedGroup.code} · Scope: {selectedGroup.branchScope.join(', ')}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm border-collapse min-w-[740px]">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                      <th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الوحدة' : 'Module'}</th>
                      {ALL_ACTION_KEYS.map((act) => (
                        <th key={act} className="px-3 py-2.5 text-center font-medium">
                          {language === 'ar' ? ACTION_LABELS[act].ar : ACTION_LABELS[act].en}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {modules.map((mod) => {
                      const granted = new Set(selectedGroup.permissions[mod.code] ?? []);
                      return (
                        <tr key={mod.code}>
                          <td className="px-4 py-2.5 text-xs font-medium">{language === 'ar' ? mod.nameAr : mod.nameEn}</td>
                          {ALL_ACTION_KEYS.map((act) => (
                            <td key={act} className="px-3 py-2.5 text-center">
                              <div className="flex justify-center">
                                <Switch
                                  checked={granted.has(act)}
                                  onCheckedChange={() =>
                                    confirmOperation({
                                      title: isAr ? 'تأكيد تعديل صلاحية المجموعة' : 'Confirm Group Permission Change',
                                      description: isAr
                                        ? `هل تريد تعديل صلاحية "${ACTION_LABELS[act].ar}" لمجموعة ${selectedGroup.nameAr}؟`
                                        : `Change "${ACTION_LABELS[act].en}" permission for group ${selectedGroup.nameEn}?`,
                                      destructive: false,
                                      onConfirm: () => toggleGroupActionPermission(selectedGroup.id, mod.code, act),
                                    })
                                  }
                                  aria-label={`${selectedGroup.code} ${mod.code} ${act}`}
                                />
                              </div>
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="sessions" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>{language === 'ar' ? 'الجلسات النشطة وتدوير التوكن' : 'Active Sessions & Refresh Tokens'}</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border p-0">
              {sessions.map((ses) => (
                <div key={ses.id} className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-foreground truncate">{ses.userNameEn}</div>
                    <div dir="ltr" className="text-muted-foreground font-mono truncate text-start">
                      {ses.deviceLabel} · {ses.ipAddress} · {ses.branchCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <StatusText
                      tone={ses.status === 'active' ? 'success' : 'neutral'}
                      label={ses.status === 'active' ? (language === 'ar' ? 'نشطة' : 'Active') : language === 'ar' ? 'ملغاة' : 'Revoked'}
                    />
                    {ses.status === 'active' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          confirmOperation({
                            title: isAr ? 'تأكيد إنهاء الجلسة' : 'Confirm Session Revocation',
                            description: isAr
                              ? `هل أنت متأكد من إنهاء جلسة "${ses.userNameEn}" (${ses.ipAddress}) فوراً؟`
                              : `Immediately revoke active session for "${ses.userNameEn}" (${ses.ipAddress})?`,
                            confirmLabel: isAr ? 'إنهاء الجلسة' : 'Revoke Session',
                            destructive: true,
                            onConfirm: () => revokeUserSession(ses.id),
                          })
                        }
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        <span>{language === 'ar' ? 'إنهاء الجلسة' : 'Revoke'}</span>
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span>{language === 'ar' ? 'سياسة المصادقة والأمان' : 'Authentication & Session Policy'}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>{language === 'ar' ? 'الحد الأدنى لكلمة المرور' : 'Min Password Length'}</Label>
                  <Input
                    type="number"
                    value={securityPolicy.minPasswordLength}
                    onChange={(e) => updateSecurityPolicy({ minPasswordLength: Math.max(8, Number(e.target.value) || 8) })}
                  />
                </div>
                <div>
                  <Label>{language === 'ar' ? 'مهلة الجلسة (دقيقة)' : 'Session Timeout (min)'}</Label>
                  <Input
                    type="number"
                    value={securityPolicy.sessionTimeoutMinutes}
                    onChange={(e) => updateSecurityPolicy({ sessionTimeoutMinutes: Math.max(5, Number(e.target.value) || 15) })}
                  />
                </div>
              </div>
              {[
                {
                  key: 'mfaRequiredForAdmins' as const,
                  ar: 'إلزام المصادقة الثنائية (MFA) للمديرين',
                  en: 'Require MFA for Administrative Roles',
                },
                {
                  key: 'refreshRotationEnabled' as const,
                  ar: 'تدوير توكن التحديث HttpOnly عند كل تجديد',
                  en: 'Rotate HttpOnly Refresh Tokens Automatically',
                },
                {
                  key: 'enforceBranchIsolation' as const,
                  ar: 'فرض عزل البيانات حسب نطاق الفروع في الخادم',
                  en: 'Enforce Strict Backend Branch Scope Isolation',
                },
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-3 rounded-md border border-border px-3.5 py-2.5">
                  <span className="text-xs font-medium">{language === 'ar' ? item.ar : item.en}</span>
                  <Switch
                    checked={Boolean(securityPolicy[item.key])}
                    onCheckedChange={(checked) =>
                      confirmOperation({
                        title: isAr ? 'تأكيد تحديث سياسة الأمان' : 'Confirm Security Policy Update',
                        description: isAr
                          ? `هل تريد ${checked ? 'تفعيل' : 'تعطيل'} "${item.ar}"؟`
                          : `${checked ? 'Enable' : 'Disable'} "${item.en}"?`,
                        destructive: !checked,
                        onConfirm: () => updateSecurityPolicy({ [item.key]: checked }),
                      })
                    }
                    aria-label={language === 'ar' ? item.ar : item.en}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={userDialogOpen} onOpenChange={setUserDialogOpen}>
        <DialogContent title={language === 'ar' ? 'إضافة مستخدم وتحديد الصلاحيات' : 'Create User & Assign Scope'}>
          <DynamicForm
            schema={userSchema}
            values={userForm}
            language={language}
            onChange={(name, nextVal) => setUserForm((prev) => ({ ...prev, [name]: nextVal }))}
            onCancel={() => setUserDialogOpen(false)}
            onSubmit={(vals) => {
              const newUser: CoreUserAccount = {
                id: `usr-${Date.now()}`,
                email: String(vals.email),
                displayNameEn: String(vals.displayNameEn),
                displayNameAr: String(vals.displayNameAr),
                primaryRole: String(vals.primaryRole) as SystemRole,
                groupIds: vals.groupId ? [String(vals.groupId)] : [],
                branchIds: [String(vals.defaultBranchId || 'br-riyadh')],
                defaultBranchId: String(vals.defaultBranchId || 'br-riyadh'),
                preferredLanguage: language,
                mfaEnabled: Boolean(vals.mfaEnabled),
                status: 'active',
                lastLoginAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
              };
              confirmOperation({
                title: isAr ? 'تأكيد إضافة المستخدم' : 'Confirm New User Account',
                description: isAr
                  ? `إنشاء حساب للمستخدم "${newUser.displayNameAr}" (${newUser.email})؟`
                  : `Create user account for "${newUser.displayNameEn}" (${newUser.email})?`,
                destructive: false,
                onConfirm: () => {
                  saveUserAccount(newUser);
                  setUserDialogOpen(false);
                },
              });
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
        <DialogContent title={language === 'ar' ? 'إنشاء مجموعة أمنية' : 'Create Security Group'}>
          <DynamicForm
            schema={[
              { name: 'code', labelAr: 'رمز المجموعة', labelEn: 'Group Code', type: 'text', required: true, dir: 'ltr', placeholderEn: 'FINANCE_APPROVERS', placeholderAr: 'FINANCE_APPROVERS' },
              {
                name: 'branchScope',
                labelAr: 'نطاق الفروع',
                labelEn: 'Branch Scope',
                type: 'select',
                options: [
                  { value: 'all', labelAr: 'جميع الفروع', labelEn: 'All Branches' },
                  ...branches.map((b) => ({ value: b.id, labelAr: b.nameAr, labelEn: b.nameEn })),
                ],
              },
              { name: 'nameAr', labelAr: 'الاسم بالعربية', labelEn: 'Name (Arabic)', type: 'text', required: true },
              { name: 'nameEn', labelAr: 'الاسم بالإنجليزية', labelEn: 'Name (English)', type: 'text', required: true, dir: 'ltr' },
              { name: 'descriptionAr', labelAr: 'الوصف بالعربية', labelEn: 'Description (Arabic)', type: 'textarea', colSpan: 2 },
            ]}
            values={groupForm}
            language={language}
            onChange={(name, nextVal) => setGroupForm((prev) => ({ ...prev, [name]: nextVal }))}
            onCancel={() => setGroupDialogOpen(false)}
            onSubmit={(vals) => {
              const newGrp: UserGroup = {
                id: `grp-${Date.now()}`,
                code: String(vals.code).toUpperCase().replace(/\s+/g, '_'),
                nameEn: String(vals.nameEn),
                nameAr: String(vals.nameAr),
                descriptionEn: String(vals.descriptionEn || vals.nameEn),
                descriptionAr: String(vals.descriptionAr || vals.nameAr),
                branchScope: [String(vals.branchScope || 'all')],
                permissions: { core: ['view'], students: ['view'] },
              };
              confirmOperation({
                title: isAr ? 'تأكيد إنشاء المجموعة الأمنية' : 'Confirm New Security Group',
                description: isAr
                  ? `إنشاء المجموعة "${newGrp.nameAr}" (${newGrp.code})؟`
                  : `Create security group "${newGrp.nameEn}" (${newGrp.code})?`,
                destructive: false,
                onConfirm: () => {
                  saveUserGroup(newGrp);
                  setSelectedGroupId(newGrp.id);
                  setGroupDialogOpen(false);
                },
              });
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
