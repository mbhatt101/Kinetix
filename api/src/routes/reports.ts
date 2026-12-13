import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

const router = Router();

function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function buildAttendanceReport(params: {
  startDate?: string;
  endDate?: string;
  department?: string;
  userId?: string;
}) {
  const now = new Date();
  const defaultEnd = now.toISOString().slice(0, 10);
  const defaultStart = new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10);

  const startDate = params.startDate || defaultStart;
  const endDate = params.endDate || defaultEnd;

  const employees = await prisma.user.findMany({
    where: {
      isActive: true,
      department: params.department || undefined,
      id: params.userId || undefined,
    },
    orderBy: { name: 'asc' },
    include: { role: { select: { name: true } } },
  });

  const userIds = employees.map((e) => e.id);

  const records = await prisma.attendanceRecord.findMany({
    where: {
      userId: { in: userIds },
      date: { gte: startDate, lte: endDate },
    },
    orderBy: [{ date: 'desc' }, { clockInAt: 'desc' }],
    include: {
      user: { select: { id: true, employeeCode: true, name: true, department: true } },
      office: { select: { id: true, name: true } },
      verifiedBy: { select: { id: true, name: true } },
    },
  });

  const approvedLeaves = await prisma.leaveRequest.findMany({
    where: {
      userId: { in: userIds },
      status: 'APPROVED',
      startDate: { lte: endDate },
      endDate: { gte: startDate },
    },
    include: { leaveType: { select: { name: true, code: true } } },
  });

  const summary = employees.map((emp) => {
    const empRecords = records.filter((r) => r.userId === emp.id);
    const empLeaves = approvedLeaves.filter((l) => l.userId === emp.id);
    const presentDays = new Set(empRecords.map((r) => r.date)).size;
    const lateCount = empRecords.filter((r) => r.status === 'LATE').length;
    const totalMinutes = empRecords.reduce((acc, r) => acc + (r.totalMinutes ?? 0), 0);
    const leaveDays = empLeaves.reduce((acc, l) => acc + l.daysCount, 0);

    return {
      userId: emp.id,
      employeeCode: emp.employeeCode,
      name: emp.name,
      email: emp.email,
      department: emp.department,
      roleName: emp.role.name,
      presentDays,
      lateCount,
      totalHours: Math.round((totalMinutes / 60) * 100) / 100,
      approvedLeaveDays: leaveDays,
    };
  });

  return { startDate, endDate, summary, records };
}

router.get('/attendance', authenticate, requirePermission('canViewAllReports'), async (req, res) => {
  const report = await buildAttendanceReport({
    startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
    endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
    department: typeof req.query.department === 'string' ? req.query.department : undefined,
    userId: typeof req.query.userId === 'string' ? req.query.userId : undefined,
  });

  res.json(report);
});

router.get('/attendance/csv', authenticate, requirePermission('canViewAllReports'), async (req, res) => {
  const report = await buildAttendanceReport({
    startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
    endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
    department: typeof req.query.department === 'string' ? req.query.department : undefined,
    userId: typeof req.query.userId === 'string' ? req.query.userId : undefined,
  });

  const headers = [
    'Employee Code',
    'Name',
    'Department',
    'Date',
    'Office',
    'Status',
    'Verification Status',
    'Verified By',
    'Clock In',
    'Clock Out',
    'Distance In (m)',
    'Total Minutes',
  ];

  const rows = report.records.map((r) =>
    [
      csvEscape(r.user.employeeCode),
      csvEscape(r.user.name),
      csvEscape(r.user.department),
      csvEscape(r.date),
      csvEscape(r.office.name),
      csvEscape(r.status),
      csvEscape(r.verificationStatus),
      csvEscape(r.verifiedBy?.name ?? ''),
      csvEscape(r.clockInAt.toISOString()),
      csvEscape(r.clockOutAt ? r.clockOutAt.toISOString() : ''),
      csvEscape(r.clockInDistanceMeters),
      csvEscape(r.totalMinutes ?? ''),
    ].join(',')
  );

  const csv = [headers.join(','), ...rows].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="attendance-report-${report.startDate}-to-${report.endDate}.csv"`
  );
  res.send(csv);
});

export default router;
