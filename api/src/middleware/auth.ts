import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { PermissionKey, parsePermissions } from '../utils/permissions';

export interface AuthUser {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  department: string;
  roleId: string;
  roleName: string;
  permissions: PermissionKey[];
  managerId: string | null;
  mustChangePassword: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const JWT_SECRET = process.env.JWT_SECRET || 'kinetix-dev-secret-change-in-production';

export function signAuthToken(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, {
    expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'],
  });
}

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid authorization token' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { sub?: string };
    if (!payload.sub) {
      res.status(401).json({ error: 'Invalid token payload' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: { role: true },
    });

    if (!user || !user.isActive) {
      res.status(401).json({ error: 'User account not found or inactive' });
      return;
    }

    req.user = {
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

    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requirePermission(...required: PermissionKey[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const hasAll = required.every((perm) => req.user!.permissions.includes(perm));
    if (!hasAll) {
      res.status(403).json({
        error: 'Forbidden: missing required permission',
        requiredPermissions: required,
      });
      return;
    }
    next();
  };
}
