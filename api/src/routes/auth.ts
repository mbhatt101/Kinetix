import crypto from 'crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthUser, signAuthToken } from '../middleware/auth';
import { parsePermissions } from '../utils/permissions';
import { OtpPurpose, sendOtpEmail } from '../utils/mailer';

const router = Router();

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const otpRequestSchema = z.object({
  email: z.string().email(),
  purpose: z.enum(['LOGIN', 'RESET_PASSWORD']),
});

const otpLoginSchema = z.object({
  email: z.string().email(),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

const resetPasswordSchema = z.object({
  email: z.string().email(),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).optional(),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

function formatAuthUser(user: {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  department: string;
  roleId: string;
  managerId: string | null;
  mustChangePassword: boolean;
  role: { name: string; permissionsJson: string };
}): AuthUser {
  return {
    id: user.id,
    employeeCode: user.employeeCode,
    name: user.name,
    email: user.email,
    department: user.department,
    roleId: user.roleId,
    roleName: user.role.name,
    permissions: parsePermissions(user.role.permissionsJson),
    managerId: user.managerId,
    mustChangePassword: user.mustChangePassword,
  };
}

function hashOtp(userId: string, otp: string): string {
  return crypto.createHash('sha256').update(`${userId}:${otp}`).digest('hex');
}

async function verifyAndConsumeOtp(
  userId: string,
  purpose: OtpPurpose,
  otp: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const record = await prisma.otpCode.findFirst({
    where: { userId, purpose, consumedAt: null },
    orderBy: { createdAt: 'desc' },
  });

  if (!record || record.expiresAt <= new Date()) {
    return { ok: false, status: 400, error: 'Invalid or expired OTP code' };
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    return {
      ok: false,
      status: 429,
      error: 'Too many failed attempts. Please request a new code.',
    };
  }

  const expected = Buffer.from(record.codeHash, 'hex');
  const actual = Buffer.from(hashOtp(userId, otp), 'hex');
  const matches = expected.length === actual.length && crypto.timingSafeEqual(expected, actual);

  if (!matches) {
    await prisma.otpCode.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    return { ok: false, status: 400, error: 'Invalid or expired OTP code' };
  }

  await prisma.otpCode.update({
    where: { id: record.id },
    data: { consumedAt: new Date() },
  });

  return { ok: true };
}

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid email or password format' });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    include: { role: true },
  });

  if (!user || !user.isActive) {
    res.status(401).json({ error: 'Invalid credentials or inactive account' });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const token = signAuthToken(user.id);
  res.json({ token, user: formatAuthUser(user) });
});

router.post('/otp/request', async (req, res) => {
  const parsed = otpRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid email or OTP purpose' });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const purpose = parsed.data.purpose;
  const genericResponse = {
    message: 'If an active account exists for this email, an OTP has been sent.',
  };

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive) {
    res.json(genericResponse);
    return;
  }

  const latest = await prisma.otpCode.findFirst({
    where: { userId: user.id, purpose },
    orderBy: { createdAt: 'desc' },
  });
  if (latest && Date.now() - latest.createdAt.getTime() < OTP_COOLDOWN_MS) {
    res.status(429).json({ error: 'Please wait 60 seconds before requesting another code.' });
    return;
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const codeHash = hashOtp(user.id, otp);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

  await prisma.$transaction([
    prisma.otpCode.updateMany({
      where: { userId: user.id, purpose, consumedAt: null },
      data: { consumedAt: new Date() },
    }),
    prisma.otpCode.create({
      data: { userId: user.id, purpose, codeHash, expiresAt },
    }),
  ]);

  await sendOtpEmail({ to: user.email, name: user.name, otp, purpose });
  res.json(genericResponse);
});

router.post('/otp/login', async (req, res) => {
  const parsed = otpLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email and 6-digit OTP are required' });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    include: { role: true },
  });

  if (!user || !user.isActive) {
    res.status(401).json({ error: 'Invalid or expired OTP code' });
    return;
  }

  const result = await verifyAndConsumeOtp(user.id, 'LOGIN', parsed.data.otp);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  const token = signAuthToken(user.id);
  res.json({ token, user: formatAuthUser(user) });
});

router.post('/password/reset', async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid password reset payload',
    });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.isActive) {
    res.status(400).json({ error: 'Invalid or expired OTP code' });
    return;
  }

  const result = await verifyAndConsumeOtp(user.id, 'RESET_PASSWORD', parsed.data.otp);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, mustChangePassword: false },
  });

  res.json({ message: 'Password has been reset successfully.' });
});

router.post('/password/change', authenticate, async (req, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid password change payload',
    });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    include: { role: true },
  });

  if (!user || !user.isActive) {
    res.status(401).json({ error: 'User account not found or inactive' });
    return;
  }

  if (!user.mustChangePassword) {
    if (!parsed.data.currentPassword) {
      res.status(400).json({ error: 'Current password is required' });
      return;
    }
    const validCurrent = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!validCurrent) {
      res.status(401).json({ error: 'Current password is incorrect' });
      return;
    }
  }

  const sameAsCurrent = await bcrypt.compare(parsed.data.newPassword, user.passwordHash);
  if (sameAsCurrent) {
    res.status(400).json({ error: 'New password must be different from your current password' });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, mustChangePassword: false },
    include: { role: true },
  });

  res.json({ user: formatAuthUser(updated) });
});

router.get('/me', authenticate, async (req, res) => {
  res.json({ user: req.user });
});

export default router;
