import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

const testDbPath = path.resolve(__dirname, '../prisma/test-beacons.db');
process.env.DATABASE_URL = `file:${testDbPath}`;
process.env.JWT_SECRET = 'test-secret';

import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

let empToken = '';
let otherToken = '';
let watchBeaconId = '';
let user1Id = '';
let user2Id = '';

beforeAll(async () => {
  if (fs.existsSync(testDbPath)) {
    fs.unlinkSync(testDbPath);
  }
  execSync('npx prisma db push --skip-generate', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: `file:${testDbPath}` },
    stdio: 'pipe',
  });

  const adminRole = await prisma.role.upsert({
    where: { name: 'BEACON_TEST_ADMIN' },
    update: {},
    create: {
      name: 'BEACON_TEST_ADMIN',
      permissionsJson: JSON.stringify(['canClockAttendance', 'canManageOffices']),
      isSystem: false,
    },
  });

  const role = await prisma.role.upsert({
    where: { name: 'BEACON_TEST_EMPLOYEE' },
    update: {},
    create: {
      name: 'BEACON_TEST_EMPLOYEE',
      permissionsJson: JSON.stringify(['canClockAttendance']),
      isSystem: false,
    },
  });

  await prisma.officeLocation.upsert({
    where: { name: 'Beacon HQ' },
    update: { isActive: true },
    create: {
      name: 'Beacon HQ',
      address: '123 Test St',
      latitude: 19.076,
      longitude: 72.8777,
      radiusMeters: 200,
    },
  });

  const passwordHash = await bcrypt.hash('Pass1234!', 10);
  const u1 = await prisma.user.upsert({
    where: { email: 'watch1@kinetix.local' },
    update: { passwordHash, roleId: adminRole.id, isActive: true },
    create: {
      employeeCode: 'BEACON101',
      name: 'Watch Admin',
      email: 'watch1@kinetix.local',
      passwordHash,
      roleId: adminRole.id,
    },
  });
  const u2 = await prisma.user.upsert({
    where: { email: 'watch2@kinetix.local' },
    update: { passwordHash, roleId: role.id, isActive: true },
    create: {
      employeeCode: 'BEACON102',
      name: 'Other User',
      email: 'watch2@kinetix.local',
      passwordHash,
      roleId: role.id,
    },
  });
  user1Id = u1.id;
  user2Id = u2.id;

  await prisma.attendanceRecord.deleteMany({ where: { userId: { in: [user1Id, user2Id] } } });
  await prisma.watchBeacon.deleteMany({ where: { userId: { in: [user1Id, user2Id] } } });

  const login1 = await request(app)
    .post('/api/auth/login')
    .send({ email: 'watch1@kinetix.local', password: 'Pass1234!' });
  empToken = login1.body.token;

  const login2 = await request(app)
    .post('/api/auth/login')
    .send({ email: 'watch2@kinetix.local', password: 'Pass1234!' });
  otherToken = login2.body.token;
});

afterAll(async () => {
  if (user1Id || user2Id) {
    await prisma.attendanceRecord.deleteMany({ where: { userId: { in: [user1Id, user2Id] } } });
    await prisma.watchBeacon.deleteMany({ where: { userId: { in: [user1Id, user2Id] } } });
  }
  await prisma.$disconnect();
  if (fs.existsSync(testDbPath)) {
    fs.unlinkSync(testDbPath);
  }
});

describe('Smartwatch Beacon & Auto Attendance API', () => {
  it('verifies and stores a Noise ColorFit Pro 2 watch identifier in the database', async () => {
    const res = await request(app)
      .post('/api/beacons/verify')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        label: 'Noise ColorFit Pro 2',
        deviceName: 'ColorFit Pro 2',
        macAddress: 'aa:bb:cc:dd:ee:01',
        rssi: -64,
      });

    expect(res.status).toBe(201);
    expect(res.body.watchBeacon.macAddress).toBe('AA:BB:CC:DD:EE:01');
    expect(res.body.watchBeacon.isVerified).toBe(true);
    watchBeaconId = res.body.watchBeacon.id;

    const listRes = await request(app)
      .get('/api/beacons/me')
      .set('Authorization', `Bearer ${empToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.watchBeacons).toHaveLength(1);
  });

  it('prevents non-admin employees from verifying/registering watches', async () => {
    const res = await request(app)
      .post('/api/beacons/verify')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({
        macAddress: 'AA:BB:CC:DD:EE:01',
        rssi: -62,
      });

    expect(res.status).toBe(403);
  });

  it('rejects beacon-register when watch identifier mismatches or RSSI is too weak', async () => {
    const mismatchRes = await request(app)
      .post('/api/attendance/beacon-register')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        watchBeaconId,
        macAddress: 'AA:BB:CC:DD:EE:99',
        rssi: -60,
      });
    expect(mismatchRes.status).toBe(403);

    const weakRes = await request(app)
      .post('/api/attendance/beacon-register')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        watchBeaconId,
        macAddress: 'AA:BB:CC:DD:EE:01',
        rssi: -95,
      });
    expect(weakRes.status).toBe(403);
  });

  it('records first registration of the day as CLOCK_IN and subsequent as CLOCK_OUT_UPDATED', async () => {
    const firstRes = await request(app)
      .post('/api/attendance/beacon-register')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        watchBeaconId,
        macAddress: 'AA:BB:CC:DD:EE:01',
        rssi: -65,
        latitude: 19.076,
        longitude: 72.8777,
      });

    expect(firstRes.status).toBe(201);
    expect(firstRes.body.action).toBe('CLOCK_IN');
    expect(firstRes.body.record.clockInSource).toBe('WATCH_BEACON');
    expect(firstRes.body.record.clockOutAt).toBeNull();

    const secondRes = await request(app)
      .post('/api/attendance/beacon-register')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        watchBeaconId,
        macAddress: 'AA:BB:CC:DD:EE:01',
        rssi: -68,
        latitude: 19.076,
        longitude: 72.8777,
      });

    expect(secondRes.status).toBe(200);
    expect(secondRes.body.action).toBe('CLOCK_OUT_UPDATED');
    expect(secondRes.body.record.id).toBe(firstRes.body.record.id);
    expect(secondRes.body.record.clockOutAt).not.toBeNull();
    expect(secondRes.body.record.clockOutSource).toBe('WATCH_BEACON');
    expect(secondRes.body.record.totalMinutes).toBeGreaterThanOrEqual(1);
  });

  it('supports a shared office watch beacon across multiple users and phones', async () => {
    const sharedVerifyRes = await request(app)
      .post('/api/beacons/verify')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        label: 'Office Front Desk Watch',
        deviceName: 'ColorFit Pro 2',
        macAddress: 'AA:BB:CC:DD:EE:02',
        rssi: -60,
        isShared: true,
      });

    expect(sharedVerifyRes.status).toBe(201);
    expect(sharedVerifyRes.body.watchBeacon.isShared).toBe(true);
    const sharedWatchId = sharedVerifyRes.body.watchBeacon.id;

    // Second user sees the shared office watch in /api/beacons/me without re-registering
    const otherListRes = await request(app)
      .get('/api/beacons/me')
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherListRes.status).toBe(200);
    expect(otherListRes.body.watchBeacons.some((b: { id: string }) => b.id === sharedWatchId)).toBe(true);

    // Second user can clock in using the same shared office watch beacon
    const otherClockInRes = await request(app)
      .post('/api/attendance/beacon-register')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({
        watchBeaconId: sharedWatchId,
        macAddress: 'AA:BB:CC:DD:EE:02',
        rssi: -64,
      });

    expect(otherClockInRes.status).toBe(201);
    expect(otherClockInRes.body.action).toBe('CLOCK_IN');
    expect(otherClockInRes.body.record.clockInSource).toBe('WATCH_BEACON');
  });
});
