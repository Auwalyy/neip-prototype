/**
 * Create (or reset) an administrator from the command line. There is no public
 * registration endpoint by design.
 *
 *   ADMIN_PASSWORD='S3cure-Passw0rd' npm run admin:create -- --email ops@example.org --name "Data Officer" [--role ANALYST] [--reset]
 *
 * The password is read from the environment so it does not end up in shell history.
 */
import { prisma } from '../config/prisma';
import { hashPassword, validatePasswordStrength } from '../services/auth.service';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = arg('email')?.trim().toLowerCase();
  const name = arg('name') ?? 'NEIP Administrator';
  const role = (arg('role') ?? 'ADMIN').toUpperCase();
  const reset = process.argv.includes('--reset');
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !/^\S+@\S+\.\S+$/.test(email)) throw new Error('Provide a valid --email');
  if (role !== 'ADMIN' && role !== 'ANALYST') throw new Error('--role must be ADMIN or ANALYST');
  if (!password) throw new Error('Set ADMIN_PASSWORD in the environment');
  const weak = validatePasswordStrength(password);
  if (weak) throw new Error(weak);

  const existing = await prisma.administrator.findUnique({ where: { email } });
  if (existing && !reset) throw new Error(`An administrator with ${email} already exists (use --reset to change the password).`);

  const passwordHash = await hashPassword(password);
  const admin = existing
    ? await prisma.administrator.update({ where: { email }, data: { passwordHash, name, role: role as 'ADMIN' | 'ANALYST', isActive: true } })
    : await prisma.administrator.create({ data: { email, name, role: role as 'ADMIN' | 'ANALYST', passwordHash } });
  console.log(`${existing ? 'Updated' : 'Created'} ${admin.role} ${admin.email} (id ${admin.id})`);
}

main()
  .catch((err) => {
    console.error(`Error: ${(err as Error).message}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
