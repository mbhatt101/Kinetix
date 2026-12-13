export const PERMISSION_CATALOG = [
  {
    key: 'canClockAttendance',
    label: 'Clock In / Out',
    description: 'Register daily attendance via geolocation',
  },
  {
    key: 'canApproveLeaves',
    label: 'Approve Team Leaves',
    description: 'Approve or reject leave requests for direct reports',
  },
  {
    key: 'canVerifyAttendance',
    label: 'Verify Team Attendance',
    description: 'Confirm or flag attendance records as second-step verification',
  },
  {
    key: 'canManageEmployees',
    label: 'Manage Employees',
    description: 'Create, edit, and deactivate employee accounts',
  },
  {
    key: 'canManageRoles',
    label: 'Manage Roles & Permissions',
    description: 'Create, edit, and delete custom roles on the fly',
  },
  {
    key: 'canManageLeaveTypes',
    label: 'Manage Leave Types',
    description: 'Create, edit, and toggle leave types and default quotas',
  },
  {
    key: 'canManageOffices',
    label: 'Manage Office Geofences',
    description: 'Configure office coordinates and geofence radii',
  },
  {
    key: 'canViewAllReports',
    label: 'View All Reports',
    description: 'Access organization-wide attendance reports and CSV exports',
  },
  {
    key: 'canManageAssets',
    label: 'Manage IT & Office Assets',
    description: 'Checkout/return equipment, run serial/QR audits, and manage consumables',
  },
] as const;

export type PermissionKey = (typeof PERMISSION_CATALOG)[number]['key'];

export const ALL_PERMISSION_KEYS: PermissionKey[] = PERMISSION_CATALOG.map((p) => p.key);

export function parsePermissions(permissionsJson: string): PermissionKey[] {
  try {
    const parsed = JSON.parse(permissionsJson);
    if (!Array.isArray(parsed)) return [];
    const valid = new Set<string>(ALL_PERMISSION_KEYS);
    return parsed.filter((item): item is PermissionKey => typeof item === 'string' && valid.has(item));
  } catch {
    return [];
  }
}
