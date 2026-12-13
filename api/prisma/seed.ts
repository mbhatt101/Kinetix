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

  // const managerRole = await prisma.role.upsert({
  //   where: { name: 'MANAGER' },
  //   update: {
  //     description: 'Team manager with leave approval and attendance verification access',
  //     permissionsJson: JSON.stringify([
  //       'canClockAttendance',
  //       'canApproveLeaves',
  //       'canVerifyAttendance',
  //     ]),
  //     isSystem: true,
  //   },
  //   create: {
  //     name: 'MANAGER',
  //     description: 'Team manager with leave approval and attendance verification access',
  //     permissionsJson: JSON.stringify([
  //       'canClockAttendance',
  //       'canApproveLeaves',
  //       'canVerifyAttendance',
  //     ]),
  //     isSystem: true,
  //   },
  // });

  // const employeeRole = await prisma.role.upsert({
  //   where: { name: 'EMPLOYEE' },
  //   update: {
  //     description: 'Standard employee',
  //     permissionsJson: JSON.stringify(['canClockAttendance']),
  //     isSystem: true,
  //   },
  //   create: {
  //     name: 'EMPLOYEE',
  //     description: 'Standard employee',
  //     permissionsJson: JSON.stringify(['canClockAttendance']),
  //     isSystem: true,
  //   },
  // });

  // const leaveTypes = [
  //   {
  //     code: 'ANNUAL',
  //     name: 'Annual Leave',
  //     description: 'Paid annual vacation leave',
  //     defaultAnnualDays: 10,
  //     isPaid: true,
  //     requiresApproval: true,
  //   },
  //   {
  //     code: 'SICK',
  //     name: 'Sick Leave',
  //     description: 'Medical and health recovery leave',
  //     defaultAnnualDays: 10,
  //     isPaid: true,
  //     requiresApproval: true,
  //   },
  //   {
  //     code: 'CASUAL',
  //     name: 'Casual Leave',
  //     description: 'Short-notice personal time off',
  //     defaultAnnualDays: 6,
  //     isPaid: true,
  //     requiresApproval: true,
  //   },
  // ];

  // const createdLeaveTypes = [];
  // for (const lt of leaveTypes) {
  //   const record = await prisma.leaveType.upsert({
  //     where: { code: lt.code },
  //     update: lt,
  //     create: lt,
  //   });
  //   createdLeaveTypes.push(record);
  // }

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

  // for (const user of [admin]) {
  //   for (const lt of createdLeaveTypes) {
  //     await prisma.leaveBalance.upsert({
  //       where: {
  //         userId_leaveTypeId_year: {
  //           userId: user.id,
  //           leaveTypeId: lt.id,
  //           year: currentYear,
  //         },
  //       },
  //       update: {},
  //       create: {
  //         userId: user.id,
  //         leaveTypeId: lt.id,
  //         year: currentYear,
  //         allocatedDays: lt.defaultAnnualDays,
  //         usedDays: 0,
  //       },
  //     });
  //   }
  // }

  const assetRows = [
    { part: 'Mac Laptop', description: 'Mac Laptop Issued To Users', date: '12/09/2026 04:08:44', serialNo: 'DMW54J49J4', employeeName: 'Vaishali Gohil' },
    { part: 'LENOVO LAPTOP', description: 'Lenovo Laptop Issued To Users', date: '12/02/2026 10:14:22', serialNo: 'MP2HKZQE', employeeName: 'Rajesh Chetiyar' },
    { part: 'LENOVO LAPTOP', description: 'Lenovo Laptop Issued To Users', date: '10/26/2026 05:44:05', serialNo: 'PF23ZX4X', employeeName: 'Oais Siddique' },
    { part: 'KeyBoard', description: 'KeyBoard Issued To Users', date: '10/07/2026 08:42:37', serialNo: '', employeeName: 'Tejaswini Kotagi' },
    { part: 'Mouse', description: 'Mouse Issued To Users', date: '10/07/2026 08:42:17', serialNo: '', employeeName: 'Tejaswini Kotagi' },
    { part: 'KeyBoard', description: 'KeyBoard Issued To Users', date: '10/07/2026 08:35:14', serialNo: '', employeeName: 'Imran Dange' },
    { part: 'Projector', description: 'Projector', date: '09/23/2026 09:44:01', serialNo: '887360000532', employeeName: 'Abhishek Chandane' },
    { part: 'Android Tablet', description: 'Android Tablet Issued To Users', date: '09/23/2026 09:43:33', serialNo: 'R52KB01KEJL', employeeName: 'Abhishek Chandane' },
    { part: 'Portable Wireless Dongle', description: 'Portable Wireless Dongle', date: '09/16/2026 09:46:19', serialNo: '', employeeName: 'Sudhakar Patnaik' },
    { part: 'LENOVO LAPTOP', description: 'Lenovo Laptop Issued To Users', date: '09/16/2026 06:03:45', serialNo: 'PF5B1C3V', employeeName: 'Sana Sayyed' },
    { part: 'Android Phone', description: 'Android Phone Issued To Users', date: '09/10/2026 09:11:14', serialNo: 'ZD222DB72J', employeeName: 'Abhishek Chandane' },
    { part: 'Dell Laptop', description: 'Dell laptop Issued to Users', date: '09/09/2026 03:50:34', serialNo: '5PTLLF3', employeeName: 'Naresh Pendyala' },
    { part: 'Android Phone', description: 'Android Phone Issued To Users', date: '09/07/2026 10:17:38', serialNo: 'RZCY7144C7Y', employeeName: 'Pranav Kapoor' },
    { part: 'Apple IPad', description: 'Apple IPad issued to User', date: '09/07/2026 09:32:24', serialNo: 'DMPG7HU5LM93', employeeName: 'Sudhakar Patnaik' },
    { part: 'Apple Phone', description: 'Apple Phone Issued To Users', date: '09/07/2026 09:14:07', serialNo: 'HT2H702H0F0R', employeeName: 'Vaishali Gohil' },
    { part: 'Mouse', description: 'Mouse Issued To Users', date: '09/07/2026 05:38:58', serialNo: '', employeeName: 'Oais Siddique' },
    { part: 'Mouse', description: 'Mouse Issued To Users', date: '09/07/2026 05:38:40', serialNo: '', employeeName: 'Ruchika Dhawan' },
    { part: 'Mouse', description: 'Mouse Issued To Users', date: '09/07/2026 05:38:11', serialNo: '', employeeName: 'Aadil Khan' },
    { part: 'Mouse', description: 'Mouse Issued To Users', date: '09/07/2026 05:15:17', serialNo: '', employeeName: 'Junaid shaikh' },
    { part: 'Mouse', description: 'Mouse Issued To Users', date: '09/07/2026 05:14:43', serialNo: '', employeeName: 'Imran Dange' },
    { part: 'Apple IPad', description: 'Apple IPad issued to User', date: '09/07/2026 05:10:31', serialNo: 'GCGVDKRZHLFC', employeeName: 'Naresh Pendyala' },
    { part: 'Apple IPad', description: 'Apple IPad issued to User', date: '09/07/2026 05:06:20', serialNo: 'JTC2YNP61K', employeeName: 'Vaishali Gohil' },
    { part: 'Mac Laptop', description: 'Mac Laptop Issued To Users', date: '09/07/2026 05:03:47', serialNo: 'C02FR3MLQ6L5', employeeName: 'Vaishali Gohil' },
    { part: 'LENOVO LAPTOP', description: 'LENOVO LAPTOP SERIES', date: '09/07/2026 04:56:18', serialNo: 'MP1S4XPF', employeeName: 'Oais Siddique' },
    { part: 'Acer Laptop', description: 'Acer Laptop Issued To Users', date: '09/07/2026 04:38:23', serialNo: 'UNK6TSI002M3789061', employeeName: 'Imran Dange' },
    { part: 'Dell Laptop', description: 'Dell laptop Issued to User', date: '09/04/2026 09:50:37', serialNo: 'JF1VLF3', employeeName: 'Lucy Dlima' },
    { part: 'LENOVO LAPTOP', description: 'LENOVO LAPTOP SERIES', date: '09/04/2026 09:32:33', serialNo: 'PG047XRL', employeeName: 'Mahendra Bhatt' },
    { part: 'LENOVO LAPTOP', description: 'LENOVO LAPTOP SERIES', date: '09/04/2026 08:00:04', serialNo: 'PF5S86BC', employeeName: 'Aadil Khan' },
    { part: 'LENOVO LAPTOP', description: 'LENOVO LAPTOP SERIES', date: '09/04/2026 07:54:32', serialNo: 'MP2Q438H', employeeName: 'Sagar Shinde' },
    { part: 'LENOVO LAPTOP', description: 'LENOVO LAPTOP SERIES', date: '09/04/2026 07:17:06', serialNo: 'PF34LT0X', employeeName: 'Vaibhavi Save' },
    { part: 'Android Phone', description: 'Android Phone Issued To Users', date: '09/02/2026 12:02:23', serialNo: '36181JEHN10799', employeeName: 'Abhishek Chandane' },
    { part: 'Apple Phone', description: 'Apple Phone Issued To Users', date: '09/02/2026 11:59:46', serialNo: 'Q37D7KV2R6', employeeName: 'Sana Sayyed' },
    { part: 'Android Phone', description: 'Android Phone Issued To Users', date: '09/02/2026 11:58:02', serialNo: 'R9ZY20A2V4P', employeeName: 'Sana Sayyed' },
    { part: 'Mac Laptop', description: 'Mac Laptop Issued To Users', date: '09/02/2026 10:45:03', serialNo: 'T41PK2RXMP', employeeName: 'Abhishek Chandane' },
    { part: 'Mac Laptop', description: 'Mac Laptop Issued To Users', date: '09/02/2026 10:19:57', serialNo: 'C02FR0H7Q6LD', employeeName: 'Tejaswini Kotagi' },
    { part: 'LENOVO LAPTOP', description: 'LENOVO LAPTOP SERIES', date: '09/02/2026 08:04:15', serialNo: 'PF5S59AZ', employeeName: 'Nitesh Pawar' },
    { part: 'Apple Phone', description: 'Apple Phone Issued To Users', date: '09/02/2026 07:05:30', serialNo: 'MP77K00TQN', employeeName: 'Tejaswini Kotagi' },
    { part: 'LENOVO LAPTOP', description: 'LENOVO LAPTOP SERIES', date: '09/02/2026 04:53:36', serialNo: 'PF24Q3HB', employeeName: 'Viral D' },
    { part: 'LENOVO LAPTOP', description: 'LENOVO LAPTOP SERIES', date: '09/01/2026 10:34:38', serialNo: 'PF3STQV2', employeeName: 'Ruchika Dhawan' },
    { part: 'LENOVO LAPTOP', description: 'LENOVO LAPTOP SERIES', date: '09/01/2026 10:31:21', serialNo: 'PF554CE2', employeeName: 'Sudhakar Patnaik' },
    { part: 'LENOVO LAPTOP', description: 'LENOVO LAPTOP SERIES', date: '08/29/2026 05:59:38', serialNo: 'PW0D0C70', employeeName: 'Pranav Kapoor' },
    { part: 'HP Laptop', description: 'HP Laptop', date: '08/29/2026 05:58:18', serialNo: '5CD2337N68', employeeName: 'Abhishek Chandane' },
    { part: 'HP Laptop', description: 'HP Laptop', date: '08/29/2026 05:56:05', serialNo: '5CD338F5ND', employeeName: 'Gregory PEREIRA' },
    { part: 'LENOVO LAPTOP', description: 'LENOVO LAPTOP SERIES', date: '08/29/2026 05:46:52', serialNo: 'PF51Y2VA', employeeName: 'Dinesh Margaj' },
    { part: 'LENOVO LAPTOP', description: 'LENOVO LAPTOP SERIES', date: '08/29/2026 05:45:36', serialNo: 'MP2HKZQE', employeeName: 'Aadil Khan' },
  ];

  const parseTransactionDate = (raw: string): Date => {
    const [datePart, timePart] = raw.split(' ');
    const [month, day, year] = datePart.split('/').map(Number);
    const [hours, minutes, seconds] = timePart.split(':').map(Number);
    return new Date(year, month - 1, day, hours, minutes, seconds);
  };

  const mapCategory = (part: string): string => {
    const p = part.toLowerCase();
    if (p.includes('laptop')) return 'LAPTOP';
    if (p.includes('phone')) return 'PHONE';
    if (p.includes('keyboard') || p.includes('mouse') || p.includes('dongle')) return 'ACCESSORY';
    return 'OTHER';
  };

  const existingUsers = await prisma.user.findMany({
    select: { id: true, name: true },
  });
  const userByName = new Map<string, string>(
    existingUsers.map((u) => [u.name.trim().toLowerCase(), u.id])
  );

  // Process oldest transactions first so shared serial numbers (e.g. MP2HKZQE)
  // reflect the latest assignee on the Asset record while preserving full history.
  const sortedRows = assetRows
    .map((row, idx) => ({
      ...row,
      rowNumber: idx + 1,
      txDate: parseTransactionDate(row.date),
    }))
    .sort((a, b) => a.txDate.getTime() - b.txDate.getTime());

  let assetTagCounter = 1;
  const tagBySerial = new Map<string, string>();
  let insertedAssets = 0;
  let skippedUnmatched = 0;

  for (const row of sortedRows) {
    const assignedToId = userByName.get(row.employeeName.trim().toLowerCase());
    if (!assignedToId) {
      skippedUnmatched++;
      continue;
    }

    const serialNumber =
      row.serialNo.trim() || `NO-SN-${String(row.rowNumber).padStart(3, '0')}`;

    let assetTag = tagBySerial.get(serialNumber);
    if (!assetTag) {
      assetTag = `AST-${String(assetTagCounter++).padStart(3, '0')}`;
      tagBySerial.set(serialNumber, assetTag);
    }

    const asset = await prisma.asset.upsert({
      where: { serialNumber },
      update: {
        status: 'CHECKED_OUT',
        assignedToId,
        checkedOutAt: row.txDate,
        officeId: hqOffice.id,
        notes: row.description,
      },
      create: {
        assetTag,
        serialNumber,
        name: row.part,
        category: mapCategory(row.part),
        brandModel: row.part,
        status: 'CHECKED_OUT',
        condition: 'GOOD',
        officeId: hqOffice.id,
        assignedToId,
        checkedOutAt: row.txDate,
        notes: row.description,
      },
    });

    const existingTx = await prisma.assetTransaction.findFirst({
      where: {
        assetId: asset.id,
        userId: assignedToId,
        action: 'CHECKOUT',
        createdAt: row.txDate,
      },
    });

    if (!existingTx) {
      await prisma.assetTransaction.create({
        data: {
          assetId: asset.id,
          userId: assignedToId,
          performedById: admin.id,
          action: 'CHECKOUT',
          conditionAtAction: 'GOOD',
          notes: row.description,
          createdAt: row.txDate,
        },
      });
    }
    insertedAssets++;
  }

  console.log(
    `Asset seed: processed ${insertedAssets} matching rows, skipped ${skippedUnmatched} unmatched employee rows.`
  );
  
  console.log('Seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    //process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
