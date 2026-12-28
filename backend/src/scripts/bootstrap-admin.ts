import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

const DEFAULT_PERMISSION_NAMES = [
  "VIEW_STUDENTS",
  "EDIT_STUDENTS",
  "VIEW_TEACHERS",
  "EDIT_TEACHERS",
  "MANAGE_SCHEDULE",
  "ACCESS_AI_SETTINGS",
  "VIEW_ATTENDANCE",
  "EDIT_ATTENDANCE",
  "VIEW_GRADES",
  "EDIT_GRADES",
] as const;

type PermissionName = (typeof DEFAULT_PERMISSION_NAMES)[number];

const DEFAULT_ROLE_PERMISSIONS: Record<Role, PermissionName[]> = {
  [Role.ADMIN]: [...DEFAULT_PERMISSION_NAMES],
  [Role.TEACHER]: [
    "VIEW_STUDENTS",
    "MANAGE_SCHEDULE",
    "VIEW_ATTENDANCE",
    "EDIT_ATTENDANCE",
    "VIEW_GRADES",
    "EDIT_GRADES",
  ],
  [Role.MANAGER]: [
    "VIEW_STUDENTS",
    "EDIT_STUDENTS",
    "VIEW_TEACHERS",
    "EDIT_TEACHERS",
    "MANAGE_SCHEDULE",
    "VIEW_ATTENDANCE",
    "EDIT_ATTENDANCE",
    "VIEW_GRADES",
    "EDIT_GRADES",
  ],
  [Role.STAFF]: [
    "VIEW_STUDENTS",
    "VIEW_TEACHERS",
    "VIEW_ATTENDANCE",
    "VIEW_GRADES",
  ],
  [Role.STUDENT]: [],
};

async function main() {
  const email = (
    process.env.SEED_ADMIN_EMAIL ||
    process.env.ADMIN_EMAIL ||
    ""
  )
    .trim()
    .toLowerCase();
  const password = (
    process.env.SEED_ADMIN_PASSWORD ||
    process.env.ADMIN_PASSWORD ||
    ""
  ).trim();

  // Always ensure default RBAC permissions exist (idempotent)
  await prisma.permission.createMany({
    data: DEFAULT_PERMISSION_NAMES.map((name) => ({ name })),
    skipDuplicates: true,
  });

  const rows: Array<{ role: Role; permission: string }> = [];
  for (const role of Object.values(Role)) {
    const perms = DEFAULT_ROLE_PERMISSIONS[role as Role] ?? [];
    for (const permission of perms) {
      rows.push({ role: role as Role, permission });
    }
  }
  if (rows.length > 0) {
    await prisma.rolePermission.createMany({
      data: rows,
      skipDuplicates: true,
    });
  }

  if (!email || !password) {
    console.log(
      "[bootstrap-admin] SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set; skipped admin upsert.",
    );
    return;
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  await prisma.user.upsert({
    where: { email },
    update: {
      role: Role.ADMIN,
      passwordHash,
    },
    create: {
      email,
      passwordHash,
      role: Role.ADMIN,
    },
  });

  console.log(`[bootstrap-admin] Admin user ensured: ${email}`);
}

main()
  .catch((err) => {
    console.error("[bootstrap-admin] Failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
