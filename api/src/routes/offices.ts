import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

const router = Router();

const officeSchema = z.object({
  name: z.string().trim().min(2).max(100),
  address: z.string().trim().max(250).optional().default(''),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusMeters: z.number().int().min(10).max(10000).default(150),
  isActive: z.boolean().default(true),
});

router.get('/', authenticate, async (req, res) => {
  const includeInactive = req.query.includeInactive === 'true';
  const offices = await prisma.officeLocation.findMany({
    where: includeInactive ? undefined : { isActive: true },
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
  });
  res.json({ offices });
});

router.post('/', authenticate, requirePermission('canManageOffices'), async (req, res) => {
  const parsed = officeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid office payload', details: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.officeLocation.findUnique({ where: { name: parsed.data.name } });
  if (existing) {
    res.status(409).json({ error: 'An office with this name already exists' });
    return;
  }

  const office = await prisma.officeLocation.create({ data: parsed.data });
  res.status(201).json({ office });
});

router.patch('/:id', authenticate, requirePermission('canManageOffices'), async (req, res) => {
  const parsed = officeSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid office update', details: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.officeLocation.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    res.status(404).json({ error: 'Office not found' });
    return;
  }

  const office = await prisma.officeLocation.update({
    where: { id: existing.id },
    data: parsed.data,
  });

  res.json({ office });
});

export default router;
