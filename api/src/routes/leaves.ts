import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

const router = Router();

const createLeaveSchema = z.object({
  leaveTypeId: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().min(3).max(500),
});

const reviewLeaveSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reviewComment: z.string().trim().max(300).optional(),
});

function calculateInclusiveDays(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0;
  }
  const diffDays = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  return diffDays;
}

router.get('/balances/me', authenticate, async (req, res) => {
  const year = req.query.year ? Number(req.query.year) : new Date().getFullYear();
  const activeTypes = await prisma.leaveType.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
  });

  const balances = await prisma.leaveBalance.findMany({
    where: { userId: req.user!.id, year },
    include: { leaveType: true },
  });

  const balanceMap = new Map(balances.map((b) => [b.leaveTypeId, b]));
  const result = activeTypes.map((lt) => {
    const existing = balanceMap.get(lt.id);
    const allocatedDays = existing?.allocatedDays ?? lt.defaultAnnualDays;
    const usedDays = existing?.usedDays ?? 0;
    return {
      leaveTypeId: lt.id,
      code: lt.code,
      name: lt.name,
      isPaid: lt.isPaid,
      requiresApproval: lt.requiresApproval,
      year,
      allocatedDays,
      usedDays,
      remainingDays: Math.max(0, allocatedDays - usedDays),
    };
  });

  res.json({ year, balances: result });
});

router.post('/', authenticate, async (req, res) => {
  const parsed = createLeaveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid leave request payload', details: parsed.error.flatten() });
    return;
  }

  const { leaveTypeId, startDate, endDate, reason } = parsed.data;
  const daysCount = calculateInclusiveDays(startDate, endDate);
  if (daysCount <= 0) {
    res.status(400).json({ error: 'End date must be on or after start date' });
    return;
  }

  const leaveType = await prisma.leaveType.findUnique({ where: { id: leaveTypeId } });
  if (!leaveType || !leaveType.isActive) {
    res.status(400).json({ error: 'Selected leave type is invalid or inactive' });
    return;
  }

  const year = Number(startDate.slice(0, 4));
  let balance = await prisma.leaveBalance.findUnique({
    where: {
      userId_leaveTypeId_year: {
        userId: req.user!.id,
        leaveTypeId: leaveType.id,
        year,
      },
    },
  });

  if (!balance) {
    balance = await prisma.leaveBalance.create({
      data: {
        userId: req.user!.id,
        leaveTypeId: leaveType.id,
        year,
        allocatedDays: leaveType.defaultAnnualDays,
        usedDays: 0,
      },
    });
  }

  const remaining = balance.allocatedDays - balance.usedDays;
  if (leaveType.defaultAnnualDays > 0 && daysCount > remaining) {
    res.status(400).json({
      error: `Insufficient ${leaveType.name} balance. Remaining: ${remaining} day(s), requested: ${daysCount} day(s).`,
    });
    return;
  }

  const autoApprove = !leaveType.requiresApproval;

  const leaveRequest = await prisma.$transaction(async (tx) => {
    const created = await tx.leaveRequest.create({
      data: {
        userId: req.user!.id,
        leaveTypeId: leaveType.id,
        startDate,
        endDate,
        daysCount,
        reason,
        status: autoApprove ? 'APPROVED' : 'PENDING',
        reviewedAt: autoApprove ? new Date() : null,
      },
      include: { leaveType: true },
    });

    if (autoApprove) {
      await tx.leaveBalance.update({
        where: { id: balance!.id },
        data: { usedDays: { increment: daysCount } },
      });
    }

    return created;
  });

  res.status(201).json({ leaveRequest });
});

router.get('/me', authenticate, async (req, res) => {
  const requests = await prisma.leaveRequest.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    include: {
      leaveType: true,
      reviewedBy: { select: { id: true, name: true, email: true } },
    },
  });

  res.json({ requests });
});

router.patch('/:id/cancel', authenticate, async (req, res) => {
  const existing = await prisma.leaveRequest.findUnique({ where: { id: req.params.id } });
  if (!existing || existing.userId !== req.user!.id) {
    res.status(404).json({ error: 'Leave request not found' });
    return;
  }
  if (existing.status !== 'PENDING') {
    res.status(400).json({ error: 'Only pending leave requests can be cancelled' });
    return;
  }

  const updated = await prisma.leaveRequest.update({
    where: { id: existing.id },
    data: { status: 'CANCELLED' },
    include: { leaveType: true },
  });

  res.json({ leaveRequest: updated });
});

router.get('/team', authenticate, requirePermission('canApproveLeaves'), async (req, res) => {
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : undefined;
  const canViewAll = req.user!.permissions.includes('canViewAllReports');

  const requests = await prisma.leaveRequest.findMany({
    where: {
      status: statusFilter,
      user: canViewAll
        ? { id: { not: req.user!.id } }
        : { managerId: req.user!.id },
    },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    include: {
      leaveType: true,
      user: { select: { id: true, employeeCode: true, name: true, email: true, department: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
  });

  res.json({ requests });
});

router.get('/calendar', authenticate, async (req, res) => {
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;

  if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    res.status(400).json({ error: 'Invalid startDate format (expected YYYY-MM-DD)' });
    return;
  }
  if (endDate && !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    res.status(400).json({ error: 'Invalid endDate format (expected YYYY-MM-DD)' });
    return;
  }

  const canViewAll = req.user!.permissions.includes('canViewAllReports');
  const canApprove = req.user!.permissions.includes('canApproveLeaves');

  const userScope = canViewAll
    ? {}
    : canApprove
    ? {
        OR: [{ userId: req.user!.id }, { user: { managerId: req.user!.id } }],
      }
    : { userId: req.user!.id };

  const dateFilter =
    startDate && endDate
      ? {
          AND: [{ startDate: { lte: endDate } }, { endDate: { gte: startDate } }],
        }
      : startDate
      ? { endDate: { gte: startDate } }
      : endDate
      ? { startDate: { lte: endDate } }
      : {};

  const requests = await prisma.leaveRequest.findMany({
    where: {
      ...userScope,
      ...dateFilter,
    },
    orderBy: [{ startDate: 'asc' }, { createdAt: 'desc' }],
    include: {
      leaveType: true,
      user: { select: { id: true, employeeCode: true, name: true, email: true, department: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
  });

  res.json({ requests });
});

router.patch('/:id/review', authenticate, requirePermission('canApproveLeaves'), async (req, res) => {
  const parsed = reviewLeaveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid review payload', details: parsed.error.flatten() });
    return;
  }

  const leaveRequest = await prisma.leaveRequest.findUnique({
    where: { id: req.params.id },
    include: { user: true, leaveType: true },
  });

  if (!leaveRequest) {
    res.status(404).json({ error: 'Leave request not found' });
    return;
  }

  const canViewAll = req.user!.permissions.includes('canViewAllReports');
  if (!canViewAll && leaveRequest.user.managerId !== req.user!.id) {
    res.status(403).json({ error: 'You can only review leave requests for your direct reports' });
    return;
  }

  if (leaveRequest.status !== 'PENDING') {
    res.status(400).json({ error: `Leave request is already ${leaveRequest.status}` });
    return;
  }

  const year = Number(leaveRequest.startDate.slice(0, 4));

  const updated = await prisma.$transaction(async (tx) => {
    if (parsed.data.decision === 'APPROVED') {
      const balance = await tx.leaveBalance.upsert({
        where: {
          userId_leaveTypeId_year: {
            userId: leaveRequest.userId,
            leaveTypeId: leaveRequest.leaveTypeId,
            year,
          },
        },
        update: {},
        create: {
          userId: leaveRequest.userId,
          leaveTypeId: leaveRequest.leaveTypeId,
          year,
          allocatedDays: leaveRequest.leaveType.defaultAnnualDays,
          usedDays: 0,
        },
      });

      const remaining = balance.allocatedDays - balance.usedDays;
      if (leaveRequest.leaveType.defaultAnnualDays > 0 && leaveRequest.daysCount > remaining) {
        throw new Error('INSUFFICIENT_BALANCE');
      }

      await tx.leaveBalance.update({
        where: { id: balance.id },
        data: { usedDays: { increment: leaveRequest.daysCount } },
      });
    }

    return tx.leaveRequest.update({
      where: { id: leaveRequest.id },
      data: {
        status: parsed.data.decision,
        reviewedById: req.user!.id,
        reviewedAt: new Date(),
        reviewComment: parsed.data.reviewComment ?? null,
      },
      include: {
        leaveType: true,
        user: { select: { id: true, employeeCode: true, name: true, email: true, department: true } },
        reviewedBy: { select: { id: true, name: true } },
      },
    });
  }).catch((err) => {
    if (err instanceof Error && err.message === 'INSUFFICIENT_BALANCE') {
      res.status(400).json({ error: 'Employee no longer has sufficient leave balance' });
      return null;
    }
    throw err;
  });

  if (updated) {
    res.json({ leaveRequest: updated });
  }
});

export default router;
