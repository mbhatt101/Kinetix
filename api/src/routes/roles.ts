import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, requirePermission } from '../middleware/auth';
import { ALL_PERMISSION_KEYS, PERMISSION_CATALOG, parsePermissions } from '../utils/permissions';

const router = Router();

const roleBodySchema = z.object({
  name: z.string().trim().min(2).max(50),
  description: z.string().trim().max(200).optional().default(''),
  permissions: z.array(z.enum(ALL_PERMISSION_KEYS as [string, ...string[]])).default([]),
});

router.get('/', authenticate, async (_req, res) => {
  const roles = await prisma.role.findMany({
    orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    include: { _count: { select: { users: true } } },
  });

  res.json({
    permissionsCatalog: PERMISSION_CATALOG,
    roles: roles.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      permissions: parsePermissions(r.permissionsJson),
      isSystem: r.isSystem,
      userCount: r._count.users,
      createdAt: r.createdAt,
    })),
  });
});

router.post('/', authenticate, requirePermission('canManageRoles'), async (req, res) => {
  const parsed = roleBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid role payload', details: parsed.error.flatten() });
    return;
  }

  const normalizedName = parsed.data.name.toUpperCase().replace(/\s+/g, '_');
  const existing = await prisma.role.findUnique({ where: { name: normalizedName } });
  if (existing) {
    res.status(409).json({ error: `Role "${normalizedName}" already exists` });
    return;
  }

  const uniquePermissions = Array.from(new Set(parsed.data.permissions));
  const created = await prisma.role.create({
    data: {
      name: normalizedName,
      description: parsed.data.description,
      permissionsJson: JSON.stringify(uniquePermissions),
      isSystem: false,
    },
  });

  res.status(201).json({
    role: {
      id: created.id,
      name: created.name,
      description: created.description,
      permissions: parsePermissions(created.permissionsJson),
      isSystem: created.isSystem,
      userCount: 0,
      createdAt: created.createdAt,
    },
  });
});

router.patch('/:id', authenticate, requirePermission('canManageRoles'), async (req, res) => {
  const parsed = roleBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid role update payload', details: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.role.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    res.status(404).json({ error: 'Role not found' });
    return;
  }

  const nextName =
    parsed.data.name && !existing.isSystem
      ? parsed.data.name.toUpperCase().replace(/\s+/g, '_')
      : existing.name;

  if (existing.name === 'ADMIN' && parsed.data.permissions) {
    if (!parsed.data.permissions.includes('canManageRoles')) {
      res.status(400).json({ error: 'ADMIN role must retain canManageRoles permission' });
      return;
    }
  }

  const updated = await prisma.role.update({
    where: { id: existing.id },
    data: {
      name: nextName,
      description: parsed.data.description ?? existing.description,
      permissionsJson: parsed.data.permissions
        ? JSON.stringify(Array.from(new Set(parsed.data.permissions)))
        : existing.permissionsJson,
    },
    include: { _count: { select: { users: true } } },
  });

  res.json({
    role: {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      permissions: parsePermissions(updated.permissionsJson),
      isSystem: updated.isSystem,
      userCount: updated._count.users,
      createdAt: updated.createdAt,
    },
  });
});

router.delete('/:id', authenticate, requirePermission('canManageRoles'), async (req, res) => {
  const role = await prisma.role.findUnique({
    where: { id: req.params.id },
    include: { _count: { select: { users: true } } },
  });

  if (!role) {
    res.status(404).json({ error: 'Role not found' });
    return;
  }
  if (role.isSystem) {
    res.status(400).json({ error: 'System roles cannot be deleted' });
    return;
  }
  if (role._count.users > 0) {
    res.status(409).json({ error: 'Reassign users before deleting this role' });
    return;
  }

  await prisma.role.delete({ where: { id: role.id } });
  res.json({ success: true });
});

export default router;
