export type PermissionKey =
  | 'canClockAttendance'
  | 'canApproveLeaves'
  | 'canVerifyAttendance'
  | 'canManageEmployees'
  | 'canManageRoles'
  | 'canManageLeaveTypes'
  | 'canManageOffices'
  | 'canViewAllReports'
  | 'canManageAssets';

export interface User {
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

export interface PermissionCatalogItem {
  key: PermissionKey;
  label: string;
  description: string;
}

export interface RoleItem {
  id: string;
  name: string;
  description: string;
  permissions: PermissionKey[];
  isSystem: boolean;
  userCount: number;
}

export interface OfficeLocation {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isActive: boolean;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  officeId: string | null;
  date: string;
  workMode?: 'OFFICE' | 'WFH';
  channel?: string;
  clockInAt: string;
  clockInLat: number;
  clockInLng: number;
  clockInDistanceMeters: number;
  clockOutAt: string | null;
  clockOutDistanceMeters: number | null;
  status: string;
  totalMinutes: number | null;
  isMocked?: boolean;
  verificationStatus?: 'UNVERIFIED' | 'VERIFIED' | 'FLAGGED';
  verifiedAt?: string | null;
  verificationNote?: string | null;
  verifiedBy?: { id: string; name: string } | null;
  office?: { id: string; name: string; radiusMeters?: number } | null;
  user?: { id: string; employeeCode: string; name: string; department: string };
}

export interface LeaveTypeItem {
  id: string;
  code: string;
  name: string;
  description: string;
  defaultAnnualDays: number;
  isPaid: boolean;
  requiresApproval: boolean;
  isActive: boolean;
}

export interface LeaveBalanceItem {
  leaveTypeId: string;
  code: string;
  name: string;
  isPaid: boolean;
  requiresApproval: boolean;
  year: number;
  allocatedDays: number;
  usedDays: number;
  remainingDays: number;
}

export interface LeaveRequestItem {
  id: string;
  userId: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  reviewComment: string | null;
  createdAt: string;
  leaveType: LeaveTypeItem;
  user?: { id: string; employeeCode: string; name: string; email: string; department: string };
  reviewedBy?: { id: string; name: string } | null;
}

export interface EmployeeItem {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  department: string;
  roleId: string;
  managerId: string | null;
  isActive: boolean;
  role: { id: string; name: string };
  manager: { id: string; name: string } | null;
}

export interface EmployeeReportSummary {
  userId: string;
  employeeCode: string;
  name: string;
  email: string;
  department: string;
  roleName: string;
  presentDays: number;
  lateCount: number;
  totalHours: number;
  approvedLeaveDays: number;
}

export interface AssetItem {
  id: string;
  assetTag: string;
  serialNumber: string;
  name: string;
  category: 'LAPTOP' | 'MONITOR' | 'PHONE' | 'ACCESSORY' | 'FURNITURE' | 'OTHER';
  brandModel: string;
  status: 'AVAILABLE' | 'CHECKED_OUT' | 'MAINTENANCE' | 'RETIRED';
  condition: 'NEW' | 'GOOD' | 'FAIR' | 'DAMAGED';
  officeId: string | null;
  assignedToId: string | null;
  checkedOutAt: string | null;
  notes: string | null;
  office?: { id: string; name: string } | null;
  assignedTo?: { id: string; employeeCode: string; name: string; department: string } | null;
}

export interface AssetAuditItem {
  id: string;
  assetId: string;
  scannedCode: string;
  auditStatus: 'VERIFIED' | 'MISSING' | 'MISMATCH' | 'DAMAGED';
  notes: string | null;
  auditedAt: string;
  asset: { id: string; assetTag: string; serialNumber: string; name: string };
  auditedBy: { id: string; name: string };
}

export interface ConsumableItem {
  id: string;
  sku: string;
  name: string;
  category: 'CABLES' | 'PERIPHERALS' | 'STATIONERY' | 'TONER' | 'OTHER';
  officeId: string | null;
  quantityOnHand: number;
  minThreshold: number;
  unit: string;
  isLowStock: boolean;
  office?: { id: string; name: string } | null;
}
