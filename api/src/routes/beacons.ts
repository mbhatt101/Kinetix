import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

const router = Router();

const verifyWatchSchema = z.object({
  label: z.string().trim().min(1).max(100).optional().default('Noise ColorFit Pro 2'),
  deviceName: z.string().trim().max(100).optional(),
  macAddress: z.string().trim().max(50).optional(),
  peripheralUuid: z.string().trim().max(100).optional(),
  serviceUuid: z.string().trim().max(100).optional(),
  manufacturerDataHex: z.string().trim().max(200).optional(),
  rssi: z.number().int().min(-120).max(0),
  rssiThreshold: z.number().int().min(-110).max(-30).optional().default(-90),
  isShared: z.boolean().optional().default(false),
  officeId: z.string().min(1).optional(),
});

const updateWatchSchema = z.object({
  label: z.string().trim().min(1).max(100).optional(),
  rssiThreshold: z.number().int().min(-110).max(-30).optional(),
  isActive: z.boolean().optional(),
  isShared: z.boolean().optional(),
  officeId: z.string().min(1).nullable().optional(),
});

function normalizeMac(mac?: string): string | null {
  const trimmed = mac?.trim();
  return trimmed ? trimmed.toUpperCase() : null;
}

function normalizeUuid(uuid?: string): string | null {
  const trimmed = uuid?.trim();
  return trimmed ? trimmed.toLowerCase() : null;
}

router.get('/me', authenticate, async (req, res) => {
  const watchBeacons = await prisma.watchBeacon.findMany({
    where: {
      isActive: true,
      OR: [
        { userId: req.user!.id },
        { isShared: true, isVerified: true },
      ],
    },
    include: {
      office: { select: { id: true, name: true } },
    },
    orderBy: [{ isVerified: 'desc' }, { updatedAt: 'desc' }],
  });
  res.json({ watchBeacons });
});

router.post('/verify', authenticate, requirePermission('canManageOffices'), async (req, res) => {
  const parsed = verifyWatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid watch beacon payload', details: parsed.error.flatten() });
    return;
  }

  const macAddress = normalizeMac(parsed.data.macAddress);
  const peripheralUuid = normalizeUuid(parsed.data.peripheralUuid);
  const serviceUuid = normalizeUuid(parsed.data.serviceUuid);

  if (!macAddress && !peripheralUuid) {
    res.status(400).json({ error: 'At least one watch identifier (macAddress or peripheralUuid) is required.' });
    return;
  }

  const conflictConditions = [
    ...(macAddress ? [{ macAddress }] : []),
    ...(peripheralUuid ? [{ peripheralUuid }] : []),
  ];

  const claimedByOther = await prisma.watchBeacon.findFirst({
    where: {
      userId: { not: req.user!.id },
      isActive: true,
      isShared: false,
      OR: conflictConditions,
    },
  });

  if (claimedByOther) {
    res.status(409).json({ error: 'This smartwatch identifier is already registered to another user.' });
    return;
  }

  if (parsed.data.isShared) {
    const existingShared = await prisma.watchBeacon.findFirst({
      where: {
        isActive: true,
        isShared: true,
        OR: conflictConditions,
      },
    });
    if (existingShared) {
      const updatedShared = await prisma.watchBeacon.update({
        where: { id: existingShared.id },
        data: { lastSeenAt: new Date() },
      });
      res.status(200).json({ watchBeacon: updatedShared });
      return;
    }
  }

  const existingOwn = await prisma.watchBeacon.findFirst({
    where: {
      userId: req.user!.id,
      OR: conflictConditions,
    },
  });

  const now = new Date();

  const watchBeacon = existingOwn
    ? await prisma.watchBeacon.update({
        where: { id: existingOwn.id },
        data: {
          label: parsed.data.label,
          deviceName: parsed.data.deviceName ?? existingOwn.deviceName,
          macAddress: macAddress ?? existingOwn.macAddress,
          peripheralUuid: peripheralUuid ?? existingOwn.peripheralUuid,
          serviceUuid: serviceUuid ?? existingOwn.serviceUuid,
          manufacturerDataHex: parsed.data.manufacturerDataHex ?? existingOwn.manufacturerDataHex,
          rssiThreshold: parsed.data.rssiThreshold,
          isShared: parsed.data.isShared,
          officeId: parsed.data.officeId ?? existingOwn.officeId,
          isVerified: true,
          verifiedAt: now,
          lastSeenAt: now,
          isActive: true,
        },
      })
    : await prisma.watchBeacon.create({
        data: {
          userId: req.user!.id,
          label: parsed.data.label,
          deviceName: parsed.data.deviceName ?? null,
          macAddress,
          peripheralUuid,
          serviceUuid,
          manufacturerDataHex: parsed.data.manufacturerDataHex ?? null,
          rssiThreshold: parsed.data.rssiThreshold,
          isShared: parsed.data.isShared,
          officeId: parsed.data.officeId ?? null,
          isVerified: true,
          verifiedAt: now,
          lastSeenAt: now,
          isActive: true,
        },
      });

  res.status(existingOwn ? 200 : 201).json({ watchBeacon });
});

router.patch('/:id', authenticate, requirePermission('canManageOffices'), async (req, res) => {
  const parsed = updateWatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid watch update payload', details: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.watchBeacon.findFirst({
    where: { id: req.params.id, userId: req.user!.id },
  });
  if (!existing) {
    res.status(404).json({ error: 'Watch beacon not found' });
    return;
  }

  const watchBeacon = await prisma.watchBeacon.update({
    where: { id: existing.id },
    data: parsed.data,
  });

  res.json({ watchBeacon });
});

router.delete('/:id', authenticate, requirePermission('canManageOffices'), async (req, res) => {
  const existing = await prisma.watchBeacon.findFirst({
    where: { id: req.params.id, userId: req.user!.id },
  });
  if (!existing) {
    res.status(404).json({ error: 'Watch beacon not found' });
    return;
  }

  await prisma.watchBeacon.update({
    where: { id: existing.id },
    data: { isActive: false },
  });

  res.json({ ok: true });
});

export default router;
