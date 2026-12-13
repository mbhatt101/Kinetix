import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

const router = Router();

const createAssetSchema = z.object({
  assetTag: z.string().trim().min(2).max(40),
  serialNumber: z.string().trim().min(2).max(80),
  name: z.string().trim().min(2).max(120),
  category: z.enum(['LAPTOP', 'MONITOR', 'PHONE', 'ACCESSORY', 'FURNITURE', 'OTHER']),
  brandModel: z.string().trim().max(120).optional().default(''),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']).default('GOOD'),
  officeId: z.string().nullable().optional(),
  notes: z.string().trim().max(300).optional(),
});

const checkoutSchema = z.object({
  userId: z.string().min(1),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']).optional(),
  notes: z.string().trim().max(300).optional(),
});

const returnSchema = z.object({
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']).default('GOOD'),
  nextStatus: z.enum(['AVAILABLE', 'MAINTENANCE']).default('AVAILABLE'),
  notes: z.string().trim().max(300).optional(),
});

const auditSchema = z.object({
  scannedCode: z.string().trim().min(1).max(80),
  auditStatus: z.enum(['VERIFIED', 'MISSING', 'MISMATCH', 'DAMAGED']),
  notes: z.string().trim().max(300).optional(),
});

const createConsumableSchema = z.object({
  sku: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  category: z.enum(['CABLES', 'PERIPHERALS', 'STATIONERY', 'TONER', 'OTHER']),
  officeId: z.string().nullable().optional(),
  quantityOnHand: z.number().int().min(0).default(0),
  minThreshold: z.number().int().min(0).default(5),
  unit: z.string().trim().min(1).max(20).default('pcs'),
});

const adjustConsumableSchema = z.object({
  delta: z.number().int().refine((v) => v !== 0, 'Delta cannot be zero'),
  reason: z.string().trim().min(2).max(200),
});

function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

router.get('/me', authenticate, async (req, res) => {
  const assets = await prisma.asset.findMany({
    where: { assignedToId: req.user!.id },
    orderBy: { checkedOutAt: 'desc' },
    include: { office: { select: { id: true, name: true } } },
  });
  res.json({ assets });
});

router.get('/audits', authenticate, requirePermission('canManageAssets'), async (_req, res) => {
  const audits = await prisma.assetAudit.findMany({
    orderBy: { auditedAt: 'desc' },
    take: 100,
    include: {
      asset: { select: { id: true, assetTag: true, serialNumber: true, name: true } },
      auditedBy: { select: { id: true, name: true } },
    },
  });
  res.json({ audits });
});

router.get('/consumables', authenticate, requirePermission('canManageAssets'), async (_req, res) => {
  const items = await prisma.consumableItem.findMany({
    orderBy: [{ name: 'asc' }],
    include: { office: { select: { id: true, name: true } } },
  });

  const mapped = items.map((item) => ({
    ...item,
    isLowStock: item.quantityOnHand <= item.minThreshold,
  }));

  res.json({
    items: mapped,
    lowStockCount: mapped.filter((i) => i.isLowStock).length,
  });
});

router.post('/consumables', authenticate, requirePermission('canManageAssets'), async (req, res) => {
  const parsed = createConsumableSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid consumable payload', details: parsed.error.flatten() });
    return;
  }

  const sku = parsed.data.sku.toUpperCase();
  const existing = await prisma.consumableItem.findUnique({ where: { sku } });
  if (existing) {
    res.status(409).json({ error: `SKU "${sku}" already exists` });
    return;
  }

  const item = await prisma.consumableItem.create({
    data: {
      ...parsed.data,
      sku,
      officeId: parsed.data.officeId || null,
    },
    include: { office: { select: { id: true, name: true } } },
  });

  res.status(201).json({
    item: { ...item, isLowStock: item.quantityOnHand <= item.minThreshold },
  });
});

router.post(
  '/consumables/:id/adjust',
  authenticate,
  requirePermission('canManageAssets'),
  async (req, res) => {
    const parsed = adjustConsumableSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid stock adjustment', details: parsed.error.flatten() });
      return;
    }

    const existing = await prisma.consumableItem.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: 'Consumable item not found' });
      return;
    }

    const nextQty = existing.quantityOnHand + parsed.data.delta;
    if (nextQty < 0) {
      res.status(400).json({
        error: `Insufficient stock. Available: ${existing.quantityOnHand} ${existing.unit}.`,
      });
      return;
    }

    const item = await prisma.$transaction(async (tx) => {
      const updated = await tx.consumableItem.update({
        where: { id: existing.id },
        data: { quantityOnHand: nextQty },
        include: { office: { select: { id: true, name: true } } },
      });

      await tx.consumableLog.create({
        data: {
          itemId: existing.id,
          delta: parsed.data.delta,
          reason: parsed.data.reason,
          performedById: req.user!.id,
        },
      });

      return updated;
    });

    res.json({
      item: { ...item, isLowStock: item.quantityOnHand <= item.minThreshold },
    });
  }
);

router.get('/reports/csv', authenticate, requirePermission('canManageAssets'), async (_req, res) => {
  const assets = await prisma.asset.findMany({
    orderBy: { assetTag: 'asc' },
    include: {
      office: { select: { name: true } },
      assignedTo: { select: { employeeCode: true, name: true } },
    },
  });

  const headers = [
    'Asset Tag',
    'Serial Number',
    'Name',
    'Category',
    'Brand/Model',
    'Status',
    'Condition',
    'Office',
    'Assigned To',
    'Checked Out At',
  ];

  const rows = assets.map((a) =>
    [
      csvEscape(a.assetTag),
      csvEscape(a.serialNumber),
      csvEscape(a.name),
      csvEscape(a.category),
      csvEscape(a.brandModel),
      csvEscape(a.status),
      csvEscape(a.condition),
      csvEscape(a.office?.name ?? ''),
      csvEscape(a.assignedTo ? `${a.assignedTo.employeeCode} - ${a.assignedTo.name}` : ''),
      csvEscape(a.checkedOutAt ? a.checkedOutAt.toISOString() : ''),
    ].join(',')
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="it-assets-inventory.csv"');
  res.send([headers.join(','), ...rows].join('\n'));
});

router.get('/lookup/:code', authenticate, requirePermission('canManageAssets'), async (req, res) => {
  const code = req.params.code.trim();
  const asset = await prisma.asset.findFirst({
    where: {
      OR: [{ assetTag: code }, { serialNumber: code }],
    },
    include: {
      office: { select: { id: true, name: true } },
      assignedTo: { select: { id: true, employeeCode: true, name: true, department: true } },
    },
  });

  if (!asset) {
    res.status(404).json({ error: `No asset found matching tag or serial "${code}"` });
    return;
  }

  res.json({ asset });
});

router.get('/', authenticate, requirePermission('canManageAssets'), async (req, res) => {
  const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
  const category =
    typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const assets = await prisma.asset.findMany({
    where: {
      status,
      category,
      OR: search
        ? [
            { assetTag: { contains: search } },
            { serialNumber: { contains: search } },
            { name: { contains: search } },
          ]
        : undefined,
    },
    orderBy: [{ status: 'asc' }, { assetTag: 'asc' }],
    include: {
      office: { select: { id: true, name: true } },
      assignedTo: { select: { id: true, employeeCode: true, name: true, department: true } },
    },
  });

  res.json({ assets });
});

router.post('/', authenticate, requirePermission('canManageAssets'), async (req, res) => {
  const parsed = createAssetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid asset payload', details: parsed.error.flatten() });
    return;
  }

  const assetTag = parsed.data.assetTag.toUpperCase();
  const existing = await prisma.asset.findFirst({
    where: { OR: [{ assetTag }, { serialNumber: parsed.data.serialNumber }] },
  });
  if (existing) {
    res.status(409).json({ error: 'Asset tag or serial number already exists' });
    return;
  }

  const asset = await prisma.asset.create({
    data: {
      ...parsed.data,
      assetTag,
      officeId: parsed.data.officeId || null,
    },
    include: {
      office: { select: { id: true, name: true } },
      assignedTo: { select: { id: true, employeeCode: true, name: true, department: true } },
    },
  });

  res.status(201).json({ asset });
});

router.post('/:id/checkout', authenticate, requirePermission('canManageAssets'), async (req, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid checkout payload', details: parsed.error.flatten() });
    return;
  }

  const asset = await prisma.asset.findUnique({ where: { id: req.params.id } });
  if (!asset) {
    res.status(404).json({ error: 'Asset not found' });
    return;
  }
  if (asset.status !== 'AVAILABLE') {
    res.status(409).json({ error: `Asset is currently ${asset.status} and cannot be checked out` });
    return;
  }

  const targetUser = await prisma.user.findUnique({ where: { id: parsed.data.userId } });
  if (!targetUser || !targetUser.isActive) {
    res.status(404).json({ error: 'Target employee not found or inactive' });
    return;
  }

  const nextCondition = parsed.data.condition ?? asset.condition;

  const updated = await prisma.$transaction(async (tx) => {
    const resAsset = await tx.asset.update({
      where: { id: asset.id },
      data: {
        status: 'CHECKED_OUT',
        assignedToId: targetUser.id,
        condition: nextCondition,
        checkedOutAt: new Date(),
      },
      include: {
        office: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, employeeCode: true, name: true, department: true } },
      },
    });

    await tx.assetTransaction.create({
      data: {
        assetId: asset.id,
        userId: targetUser.id,
        performedById: req.user!.id,
        action: 'CHECKOUT',
        conditionAtAction: nextCondition,
        notes: parsed.data.notes ?? null,
      },
    });

    return resAsset;
  });

  res.json({ asset: updated });
});

router.post('/:id/return', authenticate, requirePermission('canManageAssets'), async (req, res) => {
  const parsed = returnSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid return payload', details: parsed.error.flatten() });
    return;
  }

  const asset = await prisma.asset.findUnique({ where: { id: req.params.id } });
  if (!asset) {
    res.status(404).json({ error: 'Asset not found' });
    return;
  }
  if (asset.status !== 'CHECKED_OUT' || !asset.assignedToId) {
    res.status(409).json({ error: 'Asset is not currently checked out' });
    return;
  }

  const previousAssigneeId = asset.assignedToId;

  const updated = await prisma.$transaction(async (tx) => {
    const resAsset = await tx.asset.update({
      where: { id: asset.id },
      data: {
        status: parsed.data.nextStatus,
        assignedToId: null,
        checkedOutAt: null,
        condition: parsed.data.condition,
      },
      include: {
        office: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, employeeCode: true, name: true, department: true } },
      },
    });

    await tx.assetTransaction.create({
      data: {
        assetId: asset.id,
        userId: previousAssigneeId,
        performedById: req.user!.id,
        action: 'RETURN',
        conditionAtAction: parsed.data.condition,
        notes: parsed.data.notes ?? null,
      },
    });

    return resAsset;
  });

  res.json({ asset: updated });
});

router.post('/:id/audit', authenticate, requirePermission('canManageAssets'), async (req, res) => {
  const parsed = auditSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid audit payload', details: parsed.error.flatten() });
    return;
  }

  const asset = await prisma.asset.findUnique({ where: { id: req.params.id } });
  if (!asset) {
    res.status(404).json({ error: 'Asset not found' });
    return;
  }

  const audit = await prisma.assetAudit.create({
    data: {
      assetId: asset.id,
      auditedById: req.user!.id,
      scannedCode: parsed.data.scannedCode,
      auditStatus: parsed.data.auditStatus,
      notes: parsed.data.notes ?? null,
    },
    include: {
      asset: { select: { id: true, assetTag: true, serialNumber: true, name: true } },
      auditedBy: { select: { id: true, name: true } },
    },
  });

  res.status(201).json({ audit });
});

export default router;
