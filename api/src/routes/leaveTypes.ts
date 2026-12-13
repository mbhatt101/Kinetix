import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

const router = Router();

const createLeaveTypeSchema = z.object({
  code: z.string().trim().min(2).max(24),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(200).optional().default(''),
  defaultAnnualDays: z.number().min(0).max(365).default(0),
  isPaid: z.boolean().default(true),
  requiresApproval: z.boolean().default(true),
  isActive: z.boolean().default(true),
  allocateToExistingEmployees: z.boolean().optional().default(true),
});

const updateLeaveTypeSchema = createLeaveTypeSchema.omit({ allocateToExistingEmployees: true }).partial();

router.get('/', authenticate, async (req, res) => {
  const includeInactive = req.query.includeInactive === 'true';
  const leaveTypes = await prisma.leaveType.findMany({
    where: includeInactive ? undefined : { isActive: true },
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
  });

  res.json({ leaveTypes });
});

router.post('/', authenticate, requirePermission('canManageLeaveTypes'), async (req, res) => {
  const parsed = createLeaveTypeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid leave type payload', details: parsed.error.flatten() });
    return;
  }

  const code = parsed.data.code.toUpperCase().replace(/\s+/g, '_');
  const existing = await prisma.leaveType.findUnique({ where: { code } });
  if (existing) {
    res.status(409).json({ error: `Leave type code "${code}" already exists` });
    return;
  }

  const currentYear = new Date().getFullYear();

  const leaveType = await prisma.$transaction(async (tx) => {
    const created = await tx.leaveType.create({
      data: {
        code,
        name: parsed.data.name,
        description: parsed.data.description,
        defaultAnnualDays: parsed.data.defaultAnnualDays,
        isPaid: parsed.data.isPaid,
        requiresApproval: parsed.data.requiresApproval,
        isActive: parsed.data.isActive,
      },
    });

    if (parsed.data.allocateToExistingEmployees) {
      const activeUsers = await tx.user.findMany({
        where: { isActive: true },
        select: { id: true },
      });

      for (const u of activeUsers) {
        await tx.leaveBalance.create({
          data: {
            userId: u.id,
            leaveTypeId: created.id,
            year: currentYear,
            allocatedDays: created.defaultAnnualDays,
            usedDays: 0,
          },
        });
      }
    }

    return created;
  });

  res.status(201).json({ leaveType });
});

router.patch('/:id', authenticate, requirePermission('canManageLeaveTypes'), async (req, res) => {
  const parsed = updateLeaveTypeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid leave type update', details: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.leaveType.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    res.status(404).json({ error: 'Leave type not found' });
    return;
  }

  const updated = await prisma.leaveType.update({
    where: { id: existing.id },
    data: {
      code: parsed.data.code ? parsed.data.code.toUpperCase().replace(/\s+/g, '_') : existing.code,
      name: parsed.data.name ?? existing.name,
      description: parsed.data.description ?? existing.description,
      defaultAnnualDays: parsed.data.defaultAnnualDays ?? existing.defaultAnnualDays,
      isPaid: parsed.data.isPaid ?? existing.isPaid,
      requiresApproval: parsed.data.requiresApproval ?? existing.requiresApproval,
      isActive: parsed.data.isActive ?? existing.isActive,
    },
  });

  res.json({ leaveType: updated });
});

export default router;
