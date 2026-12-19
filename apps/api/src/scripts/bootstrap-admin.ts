import 'reflect-metadata';
import * as argon2 from 'argon2';
import { PrismaClient } from '@edu-erp/database';

const required = [
  'DATABASE_URL',
  'INITIAL_ORG_NAME',
  'INITIAL_ORG_CODE',
  'INITIAL_ADMIN_USERNAME',
  'INITIAL_ADMIN_PASSWORD',
  'INITIAL_ADMIN_DISPLAY_NAME',
] as const;

for (const key of required) {
  if (!process.env[key]?.trim()) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

const prisma = new PrismaClient();

async function bootstrap(): Promise<void> {
  const orgName = process.env.INITIAL_ORG_NAME!.trim();
  const orgCode = process.env.INITIAL_ORG_CODE!.trim().toUpperCase();
  const username = process.env.INITIAL_ADMIN_USERNAME!.trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD!;
  const displayName = process.env.INITIAL_ADMIN_DISPLAY_NAME!.trim();

  if (password.length < 14) {
    throw new Error('INITIAL_ADMIN_PASSWORD must contain at least 14 characters.');
  }
  if (!/^[a-z0-9][a-z0-9._-]{2,79}$/.test(username)) {
    throw new Error('INITIAL_ADMIN_USERNAME must be 3-80 lowercase letters, digits, dots, underscores or hyphens.');
  }

  const existing = await prisma.organization.count();
  if (existing > 0) {
    throw new Error('Initial setup is disabled because an organization already exists. Use normal administration workflows.');
  }

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const setup = await prisma.$transaction(async (tx) => {
    const organization = await tx.organization.create({
      data: {
        name: orgName,
        code: orgCode,
        defaultLocale: 'ar',
        timezone: 'Asia/Aden',
        currencyCode: 'YER',
      },
    });

    const branch = await tx.branch.create({
      data: {
        organizationId: organization.id,
        code: 'MAIN',
        name: 'Main Branch',
        nameAr: 'الفرع الرئيسي',
      },
    });

    const adminRole = await tx.role.create({
      data: {
        organizationId: organization.id,
        code: 'SYSTEM_ADMIN',
        name: 'System Administrator',
        description: 'Initial organization administrator',
        isSystem: true,
      },
    });

    const adminPermission = await tx.permission.create({
      data: {
        code: '*',
        module: 'system',
        resource: '*',
        action: '*',
        description: 'All permissions for the initial system administrator',
      },
    });

    const user = await tx.user.create({
      data: {
        organizationId: organization.id,
        username,
        passwordHash,
        displayName,
        status: 'ACTIVE',
        mustChangePassword: true,
      },
    });

    await tx.userRole.create({ data: { userId: user.id, roleId: adminRole.id } });
    await tx.rolePermission.create({
      data: { roleId: adminRole.id, permissionId: adminPermission.id },
    });
    await tx.userBranchAccess.create({
      data: { userId: user.id, branchId: branch.id },
    });
    await tx.auditLog.create({
      data: {
        organizationId: organization.id,
        userId: user.id,
        branchId: branch.id,
        action: 'CREATE',
        module: 'system',
        resource: 'initial_setup',
        resourceId: user.id,
        metadata: { organizationCode: organization.code, username },
      },
    });
    return { organizationId: organization.id, branchId: branch.id };
  });

  process.stdout.write(`Initial organization and administrator created successfully.\nOrganization ID: ${setup.organizationId}\nBranch ID: ${setup.branchId}\nRemove bootstrap credentials from the environment now.\n`);
}

bootstrap()
  .catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
