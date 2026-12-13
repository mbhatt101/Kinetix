import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { ALL_PERMISSION_KEYS } from '../src/utils/permissions';

const prisma = new PrismaClient();

async function main() {
  const currentYear = new Date().getFullYear();

  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {
      description: 'Full system administrator',
      permissionsJson: JSON.stringify(ALL_PERMISSION_KEYS),
      isSystem: true,
    },
    create: {
      name: 'ADMIN',
      description: 'Full system administrator',
      permissionsJson: JSON.stringify(ALL_PERMISSION_KEYS),
      isSystem: true,
    },
  });

  const managerRole = await prisma.role.upsert({
    where: { name: 'MANAGER' },
    update: {
      description: 'Team manager with leave approval and attendance verification access',
      permissionsJson: JSON.stringify([
        'canClockAttendance',
        'canApproveLeaves',
        'canVerifyAttendance',
      ]),
      isSystem: true,
    },
    create: {
      name: 'MANAGER',
      description: 'Team manager with leave approval and attendance verification access',
      permissionsJson: JSON.stringify([
        'canClockAttendance',
        'canApproveLeaves',
        'canVerifyAttendance',
      ]),
      isSystem: true,
    },
  });

  const employeeRole = await prisma.role.upsert({
    where: { name: 'EMPLOYEE' },
    update: {
      description: 'Standard employee',
      permissionsJson: JSON.stringify(['canClockAttendance']),
      isSystem: true,
    },
    create: {
      name: 'EMPLOYEE',
      description: 'Standard employee',
      permissionsJson: JSON.stringify(['canClockAttendance']),
      isSystem: true,
    },
  });

  const leaveTypes = [
    {
      code: 'ANNUAL',
      name: 'Annual Leave',
      description: 'Paid annual vacation leave',
      defaultAnnualDays: 10,
      isPaid: true,
      requiresApproval: true,
    },
    {
      code: 'SICK',
      name: 'Sick Leave',
      description: 'Medical and health recovery leave',
      defaultAnnualDays: 10,
      isPaid: true,
      requiresApproval: true,
    },
    {
      code: 'CASUAL',
      name: 'Casual Leave',
      description: 'Short-notice personal time off',
      defaultAnnualDays: 6,
      isPaid: true,
      requiresApproval: true,
    },
  ];

  const createdLeaveTypes = [];
  for (const lt of leaveTypes) {
    const record = await prisma.leaveType.upsert({
      where: { code: lt.code },
      update: lt,
      create: lt,
    });
    createdLeaveTypes.push(record);
  }

  const hqOffice = await prisma.officeLocation.upsert({
    where: { name: 'MLD Center' },
    update: {
      address: 'Shanti Nagar, Andheri East, Mumbai, Maharashtra 400093',
      latitude: 19.1194693,
      longitude: 72.8650943,
      radiusMeters: 20,
      isActive: true,
    },
    create: {
      name: 'MLD Center',
      address: 'Shanti Nagar, Andheri East, Mumbai, Maharashtra 400093',
      latitude: 19.1194693,
      longitude: 72.8650943,
      radiusMeters: 20,
      isActive: true,
    },
  });

  const passwordHash = await bcrypt.hash('Password123!', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'mbhatt@peopleplussoftware.com' },
    update: {},
    create: {
      employeeCode: 'EMP-001',
      name: 'Mahendra Bhatt',
      email: 'mbhatt@peopleplussoftware.com',
      passwordHash,
      roleId: adminRole.id,
      department: 'Engineering',
    },
  });

  for (const user of [admin]) {
    for (const lt of createdLeaveTypes) {
      await prisma.leaveBalance.upsert({
        where: {
          userId_leaveTypeId_year: {
            userId: user.id,
            leaveTypeId: lt.id,
            year: currentYear,
          },
        },
        update: {},
        create: {
          userId: user.id,
          leaveTypeId: lt.id,
          year: currentYear,
          allocatedDays: lt.defaultAnnualDays,
          usedDays: 0,
        },
      });
    }
  }
  
  console.log('Seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
