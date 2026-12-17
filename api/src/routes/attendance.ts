import { Router, Request } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, requirePermission } from '../middleware/auth';
import { evaluateGeofence } from '../utils/geofence';

const router = Router();

const clockPayloadSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracyMeters: z.number().min(0).optional(),
  isMocked: z.boolean().optional().default(false),
  notes: z.string().max(300).optional(),
});

function todayDateStr(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function computeStatus(now: Date): string {
  const lateHour = Number(process.env.LATE_AFTER_HOUR ?? 9);
  const lateMinute = Number(process.env.LATE_AFTER_MINUTE ?? 30);
  const hour = now.getHours();
  const minute = now.getMinutes();
  if (hour > lateHour || (hour === lateHour && minute > lateMinute)) {
    return 'LATE';
  }
  return 'PRESENT';
}

function validateLocationSecurity(
  isMocked: boolean,
  accuracyMeters?: number,
  maxAccuracyEnv = Number(process.env.MAX_GPS_ACCURACY_METERS ?? 50)
): { status: number; error: string } | null {
  if (isMocked) {
    return {
      status: 403,
      error: 'Mocked or spoofed GPS location detected. Attendance rejected.',
    };
  }
  if (accuracyMeters !== undefined && accuracyMeters > maxAccuracyEnv) {
    return {
      status: 400,
      error: `GPS accuracy too low (±${Math.round(accuracyMeters)}m). Required: ≤${maxAccuracyEnv}m.`,
    };
  }
  return null;
}

const webClockOutSchema = z.object({
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  accuracyMeters: z.number().min(0).optional(),
});

function isMobileUserAgent(req: Request): boolean {
  if (req.get('sec-ch-ua-mobile') === '?1') {
    return true;
  }
  const ua = req.get('user-agent') ?? '';
  return /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile|tablet/i.test(ua);
}

router.post('/clock-in', authenticate, requirePermission('canClockAttendance'), async (req, res) => {
  const parsed = clockPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid coordinates payload', details: parsed.error.flatten() });
    return;
  }

  const { latitude, longitude, accuracyMeters, isMocked, notes } = parsed.data;
  const securityError = validateLocationSecurity(isMocked, accuracyMeters);
  if (securityError) {
    res.status(securityError.status).json({ error: securityError.error });
    return;
  }
  const activeOffices = await prisma.officeLocation.findMany({ where: { isActive: true } });

  if (activeOffices.length === 0) {
    res.status(400).json({ error: 'No active office locations configured' });
    return;
  }

  const check = evaluateGeofence(latitude, longitude, activeOffices);
  if (!check.allowed || !check.nearestOffice || check.distanceMeters === null) {
    res.status(403).json({
      error: 'Outside office geofence',
      nearestOffice: check.nearestOffice
        ? {
            id: check.nearestOffice.id,
            name: check.nearestOffice.name,
            radiusMeters: check.nearestOffice.radiusMeters,
          }
        : null,
      distanceMeters: check.distanceMeters,
    });
    return;
  }

  const now = new Date();
  const dateStr = todayDateStr(now);

  const openRecord = await prisma.attendanceRecord.findFirst({
    where: {
      userId: req.user!.id,
      date: dateStr,
      clockOutAt: null,
    },
  });

  if (openRecord) {
    res.status(409).json({ error: 'Already clocked in today. Please clock out first.' });
    return;
  }

  const record = await prisma.attendanceRecord.create({
    data: {
      userId: req.user!.id,
      officeId: check.nearestOffice.id,
      date: dateStr,
      clockInAt: now,
      clockInLat: latitude,
      clockInLng: longitude,
      clockInDistanceMeters: check.distanceMeters,
      status: computeStatus(now),
      isMocked,
      accuracyMeters: accuracyMeters ?? null,
      notes: notes ?? null,
    },
    include: {
      office: { select: { id: true, name: true, radiusMeters: true } },
    },
  });

  res.status(201).json({ record });
});

router.post('/clock-out', authenticate, requirePermission('canClockAttendance'), async (req, res) => {
  const parsed = clockPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid coordinates payload', details: parsed.error.flatten() });
    return;
  }

  const { latitude, longitude, accuracyMeters, isMocked } = parsed.data;
  const securityError = validateLocationSecurity(isMocked, accuracyMeters);
  if (securityError) {
    res.status(securityError.status).json({ error: securityError.error });
    return;
  }

  const activeOffices = await prisma.officeLocation.findMany({ where: { isActive: true } });
  const check = evaluateGeofence(latitude, longitude, activeOffices);

  if (!check.allowed || !check.nearestOffice || check.distanceMeters === null) {
    res.status(403).json({
      error: 'Outside office geofence',
      nearestOffice: check.nearestOffice
        ? {
            id: check.nearestOffice.id,
            name: check.nearestOffice.name,
            radiusMeters: check.nearestOffice.radiusMeters,
          }
        : null,
      distanceMeters: check.distanceMeters,
    });
    return;
  }

  const openRecord = await prisma.attendanceRecord.findFirst({
    where: {
      userId: req.user!.id,
      clockOutAt: null,
    },
    orderBy: { clockInAt: 'desc' },
  });

  if (!openRecord) {
    res.status(404).json({ error: 'No active clock-in found to clock out from' });
    return;
  }

  const now = new Date();
  const totalMinutes = Math.max(
    1,
    Math.round((now.getTime() - openRecord.clockInAt.getTime()) / 60000)
  );

  const record = await prisma.attendanceRecord.update({
    where: { id: openRecord.id },
    data: {
      clockOutAt: now,
      clockOutLat: latitude,
      clockOutLng: longitude,
      clockOutDistanceMeters: check.distanceMeters,
      totalMinutes,
    },
    include: {
      office: { select: { id: true, name: true, radiusMeters: true } },
    },
  });

  res.json({ record });
});

router.post('/web-clock-in', authenticate, requirePermission('canClockAttendance'), async (req, res) => {
  if (isMobileUserAgent(req)) {
    res.status(403).json({
      error: 'Web WFH auto clock-in is restricted to desktop, laptop, or Mac browsers.',
    });
    return;
  }

  const parsed = clockPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid coordinates payload', details: parsed.error.flatten() });
    return;
  }

  const { latitude, longitude, accuracyMeters, isMocked, notes } = parsed.data;
  const maxWebAccuracy = Number(process.env.WEB_MAX_GPS_ACCURACY_METERS ?? 100);
  const securityError = validateLocationSecurity(isMocked, accuracyMeters, maxWebAccuracy);
  if (securityError) {
    res.status(securityError.status).json({ error: securityError.error });
    return;
  }

  const activeOffices = await prisma.officeLocation.findMany({ where: { isActive: true } });
  const check = evaluateGeofence(latitude, longitude, activeOffices);

  const now = new Date();
  const dateStr = todayDateStr(now);

  const openRecord = await prisma.attendanceRecord.findFirst({
    where: {
      userId: req.user!.id,
      date: dateStr,
      clockOutAt: null,
    },
    orderBy: { clockInAt: 'desc' },
    include: {
      office: { select: { id: true, name: true, radiusMeters: true } },
    },
  });

  if (check.allowed && check.nearestOffice) {
    res.json({
      action: 'USE_MOBILE_APP',
      office: {
        id: check.nearestOffice.id,
        name: check.nearestOffice.name,
        radiusMeters: check.nearestOffice.radiusMeters,
      },
      alreadyClockedIn: Boolean(openRecord),
    });
    return;
  }

  if (openRecord) {
    res.json({
      action: 'ALREADY_CLOCKED_IN',
      record: openRecord,
    });
    return;
  }

  const record = await prisma.attendanceRecord.create({
    data: {
      userId: req.user!.id,
      officeId: null,
      date: dateStr,
      workMode: 'WFH',
      channel: 'WEB_DESKTOP',
      clockInAt: now,
      clockInLat: latitude,
      clockInLng: longitude,
      clockInDistanceMeters: check.distanceMeters ?? 0,
      status: computeStatus(now),
      isMocked,
      accuracyMeters: accuracyMeters ?? null,
      notes: notes ?? 'Auto clocked in via Web (WFH)',
    },
    include: {
      office: { select: { id: true, name: true, radiusMeters: true } },
    },
  });

  res.status(201).json({ action: 'CLOCKED_IN_WFH', record });
});

router.post('/web-clock-out', authenticate, requirePermission('canClockAttendance'), async (req, res) => {
  const parsed = webClockOutSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid clock-out payload', details: parsed.error.flatten() });
    return;
  }

  const openRecord = await prisma.attendanceRecord.findFirst({
    where: {
      userId: req.user!.id,
      clockOutAt: null,
      channel: 'WEB_DESKTOP',
    },
    orderBy: { clockInAt: 'desc' },
  });

  if (!openRecord) {
    res.json({ clockedOut: false, message: 'No active web WFH shift found' });
    return;
  }

  const { latitude, longitude } = parsed.data;
  let clockOutDistanceMeters: number | null = null;
  if (latitude !== undefined && longitude !== undefined) {
    const activeOffices = await prisma.officeLocation.findMany({ where: { isActive: true } });
    const check = evaluateGeofence(latitude, longitude, activeOffices);
    clockOutDistanceMeters = check.distanceMeters;
  }

  const now = new Date();
  const totalMinutes = Math.max(
    1,
    Math.round((now.getTime() - openRecord.clockInAt.getTime()) / 60000)
  );

  const record = await prisma.attendanceRecord.update({
    where: { id: openRecord.id },
    data: {
      clockOutAt: now,
      clockOutLat: latitude ?? null,
      clockOutLng: longitude ?? null,
      clockOutDistanceMeters,
      totalMinutes,
    },
    include: {
      office: { select: { id: true, name: true, radiusMeters: true } },
    },
  });

  res.json({ clockedOut: true, record });
});

router.get('/today', authenticate, async (req, res) => {
  const dateStr = todayDateStr();
  const records = await prisma.attendanceRecord.findMany({
    where: { userId: req.user!.id, date: dateStr },
    orderBy: { clockInAt: 'desc' },
    include: { office: { select: { id: true, name: true, radiusMeters: true } } },
  });

  const activeShift = records.find((r) => r.clockOutAt === null) ?? null;
  res.json({ date: dateStr, activeShift, records });
});

router.get('/me', authenticate, async (req, res) => {
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;

  const records = await prisma.attendanceRecord.findMany({
    where: {
      userId: req.user!.id,
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: [{ date: 'desc' }, { clockInAt: 'desc' }],
    include: {
      office: { select: { id: true, name: true, radiusMeters: true } },
      verifiedBy: { select: { id: true, name: true } },
    },
    take: 100,
  });

  res.json({ records });
});

const verifySchema = z.object({
  status: z.enum(['VERIFIED', 'FLAGGED', 'UNVERIFIED']),
  verificationNote: z.string().trim().max(300).optional(),
});

router.get('/team', authenticate, async (req, res) => {
  const canVerify = req.user!.permissions.includes('canVerifyAttendance');
  const canViewAll = req.user!.permissions.includes('canViewAllReports');
  const canApprove = req.user!.permissions.includes('canApproveLeaves');

  if (!canVerify && !canViewAll && !canApprove) {
    res.status(403).json({ error: 'Forbidden: missing attendance verification permission' });
    return;
  }

  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
  const verificationStatus =
    typeof req.query.verificationStatus === 'string' ? req.query.verificationStatus : undefined;

  const records = await prisma.attendanceRecord.findMany({
    where: {
      date: { gte: startDate, lte: endDate },
      verificationStatus: verificationStatus || undefined,
      user: canViewAll
        ? { id: { not: req.user!.id } }
        : { managerId: req.user!.id },
    },
    orderBy: [{ date: 'desc' }, { clockInAt: 'desc' }],
    include: {
      user: { select: { id: true, employeeCode: true, name: true, department: true } },
      office: { select: { id: true, name: true, radiusMeters: true } },
      verifiedBy: { select: { id: true, name: true } },
    },
    take: 200,
  });

  res.json({ records });
});

router.patch('/:id/verify', authenticate, async (req, res) => {
  const canVerify = req.user!.permissions.includes('canVerifyAttendance');
  const canViewAll = req.user!.permissions.includes('canViewAllReports');
  const canApprove = req.user!.permissions.includes('canApproveLeaves');

  if (!canVerify && !canViewAll && !canApprove) {
    res.status(403).json({ error: 'Forbidden: missing attendance verification permission' });
    return;
  }

  const parsed = verifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid verification payload', details: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.attendanceRecord.findUnique({
    where: { id: req.params.id },
    include: { user: true },
  });

  if (!existing) {
    res.status(404).json({ error: 'Attendance record not found' });
    return;
  }

  if (!canViewAll && existing.user.managerId !== req.user!.id) {
    res.status(403).json({ error: 'You can only verify attendance for your direct reports' });
    return;
  }

  const isReset = parsed.data.status === 'UNVERIFIED';
  const record = await prisma.attendanceRecord.update({
    where: { id: existing.id },
    data: {
      verificationStatus: parsed.data.status,
      verifiedById: isReset ? null : req.user!.id,
      verifiedAt: isReset ? null : new Date(),
      verificationNote: parsed.data.verificationNote ?? null,
    },
    include: {
      user: { select: { id: true, employeeCode: true, name: true, department: true } },
      office: { select: { id: true, name: true, radiusMeters: true } },
      verifiedBy: { select: { id: true, name: true } },
    },
  });

  res.json({ record });
});

router.post('/web-clock-in', authenticate, requirePermission('canClockAttendance'), async (req, res) => {
  if (isMobileUserAgent(req)) {
    res.status(403).json({
      error: 'Web WFH auto clock-in is restricted to desktop, laptop, or Mac browsers.',
    });
    return;
  }

  const parsed = clockPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid coordinates payload', details: parsed.error.flatten() });
    return;
  }

  const { latitude, longitude, accuracyMeters, isMocked, notes } = parsed.data;
  const maxWebAccuracy = Number(process.env.WEB_MAX_GPS_ACCURACY_METERS ?? 100);
  const securityError = validateLocationSecurity(isMocked, accuracyMeters, maxWebAccuracy);
  if (securityError) {
    res.status(securityError.status).json({ error: securityError.error });
    return;
  }

  const activeOffices = await prisma.officeLocation.findMany({ where: { isActive: true } });
  const check = evaluateGeofence(latitude, longitude, activeOffices);

  const now = new Date();
  const dateStr = todayDateStr(now);

  const openRecord = await prisma.attendanceRecord.findFirst({
    where: {
      userId: req.user!.id,
      date: dateStr,
      clockOutAt: null,
    },
    orderBy: { clockInAt: 'desc' },
    include: {
      office: { select: { id: true, name: true, radiusMeters: true } },
    },
  });

  if (check.allowed && check.nearestOffice) {
    res.json({
      action: 'USE_MOBILE_APP',
      office: {
        id: check.nearestOffice.id,
        name: check.nearestOffice.name,
        radiusMeters: check.nearestOffice.radiusMeters,
      },
      alreadyClockedIn: Boolean(openRecord),
    });
    return;
  }

  if (openRecord) {
    res.json({
      action: 'ALREADY_CLOCKED_IN',
      record: openRecord,
    });
    return;
  }

  const record = await prisma.attendanceRecord.create({
    data: {
      userId: req.user!.id,
      officeId: null,
      date: dateStr,
      workMode: 'WFH',
      channel: 'WEB_DESKTOP',
      clockInAt: now,
      clockInLat: latitude,
      clockInLng: longitude,
      clockInDistanceMeters: check.distanceMeters ?? 0,
      status: computeStatus(now),
      isMocked,
      accuracyMeters: accuracyMeters ?? null,
      notes: notes ?? 'Auto clocked in via Web (WFH)',
    },
    include: {
      office: { select: { id: true, name: true, radiusMeters: true } },
    },
  });

  res.status(201).json({ action: 'CLOCKED_IN_WFH', record });
});

router.post('/web-clock-out', authenticate, requirePermission('canClockAttendance'), async (req, res) => {
  const parsed = webClockOutSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid clock-out payload', details: parsed.error.flatten() });
    return;
  }

  const openRecord = await prisma.attendanceRecord.findFirst({
    where: {
      userId: req.user!.id,
      clockOutAt: null,
      channel: 'WEB_DESKTOP',
    },
    orderBy: { clockInAt: 'desc' },
  });

  if (!openRecord) {
    res.json({ clockedOut: false, message: 'No active web WFH shift found' });
    return;
  }

  const { latitude, longitude } = parsed.data;
  let clockOutDistanceMeters: number | null = null;
  if (latitude !== undefined && longitude !== undefined) {
    const activeOffices = await prisma.officeLocation.findMany({ where: { isActive: true } });
    const check = evaluateGeofence(latitude, longitude, activeOffices);
    clockOutDistanceMeters = check.distanceMeters;
  }

  const now = new Date();
  const totalMinutes = Math.max(
    1,
    Math.round((now.getTime() - openRecord.clockInAt.getTime()) / 60000)
  );

  const record = await prisma.attendanceRecord.update({
    where: { id: openRecord.id },
    data: {
      clockOutAt: now,
      clockOutLat: latitude ?? null,
      clockOutLng: longitude ?? null,
      clockOutDistanceMeters,
      totalMinutes,
    },
    include: {
      office: { select: { id: true, name: true, radiusMeters: true } },
    },
  });

  res.json({ clockedOut: true, record });
});

export default router;
