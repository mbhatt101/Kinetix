import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

const testDbPath = path.resolve(__dirname, '../prisma/test.db');
process.env.DATABASE_URL = `file:${testDbPath}`;
process.env.JWT_SECRET = 'test-secret';

import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { ALL_PERMISSION_KEYS } from '../src/utils/permissions';
import { evaluateGeofence, haversineDistanceMeters } from '../src/utils/geofence';
import * as mailer from '../src/utils/mailer';

let adminToken = '';
let managerToken = '';
let empToken = '';
let hqOfficeId = '';
let annualLeaveTypeId = '';

beforeAll(async () => {
  if (fs.existsSync(testDbPath)) {
    fs.unlinkSync(testDbPath);
  }
  execSync('npx prisma db push --skip-generate', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: `file:${testDbPath}` },
    stdio: 'pipe',
  });

  const adminRole = await prisma.role.create({
    data: {
      name: 'ADMIN',
      permissionsJson: JSON.stringify(ALL_PERMISSION_KEYS),
      isSystem: true,
    },
  });
  const managerRole = await prisma.role.create({
    data: {
      name: 'MANAGER',
      permissionsJson: JSON.stringify([
        'canClockAttendance',
        'canApproveLeaves',
        'canVerifyAttendance',
      ]),
      isSystem: true,
    },
  });
  const empRole = await prisma.role.create({
    data: {
      name: 'EMPLOYEE',
      permissionsJson: JSON.stringify(['canClockAttendance']),
      isSystem: true,
    },
  });

  const passwordHash = await bcrypt.hash('Password123!', 10);
  const admin = await prisma.user.create({
    data: {
      employeeCode: 'T-001',
      name: 'Test Admin',
      email: 'admin@test.local',
      passwordHash,
      roleId: adminRole.id,
      department: 'HR',
    },
  });
  const manager = await prisma.user.create({
    data: {
      employeeCode: 'T-002',
      name: 'Test Manager',
      email: 'manager@test.local',
      passwordHash,
      roleId: managerRole.id,
      department: 'Engineering',
      managerId: admin.id,
    },
  });
  const emp = await prisma.user.create({
    data: {
      employeeCode: 'T-003',
      name: 'Test Employee',
      email: 'emp@test.local',
      passwordHash,
      roleId: empRole.id,
      department: 'Engineering',
      managerId: manager.id,
    },
  });

  const office = await prisma.officeLocation.create({
    data: {
      name: 'Test HQ',
      address: '100 Main St',
      latitude: 37.7749,
      longitude: -122.4194,
      radiusMeters: 150,
    },
  });
  hqOfficeId = office.id;

  const annual = await prisma.leaveType.create({
    data: {
      code: 'ANNUAL',
      name: 'Annual Leave',
      defaultAnnualDays: 15,
      isPaid: true,
      requiresApproval: true,
    },
  });
  annualLeaveTypeId = annual.id;

  await prisma.leaveBalance.create({
    data: {
      userId: emp.id,
      leaveTypeId: annual.id,
      year: new Date().getFullYear(),
      allocatedDays: 15,
      usedDays: 0,
    },
  });

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@test.local', password: 'Password123!' });
  adminToken = adminLogin.body.token;

  const managerLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'manager@test.local', password: 'Password123!' });
  managerToken = managerLogin.body.token;

  const empLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'emp@test.local', password: 'Password123!' });
  empToken = empLogin.body.token;
});

afterAll(async () => {
  await prisma.$disconnect();
  if (fs.existsSync(testDbPath)) {
    fs.unlinkSync(testDbPath);
  }
});

describe('Geofence utility', () => {
  it('computes accurate Haversine distance and evaluates radius', () => {
    const distSame = haversineDistanceMeters(37.7749, -122.4194, 37.7749, -122.4194);
    expect(distSame).toBe(0);

    const checkInside = evaluateGeofence(37.7752, -122.4194, [
      { id: '1', name: 'HQ', latitude: 37.7749, longitude: -122.4194, radiusMeters: 150 },
    ]);
    expect(checkInside.allowed).toBe(true);
    expect(checkInside.distanceMeters).toBeLessThan(150);

    const checkOutside = evaluateGeofence(37.79, -122.4194, [
      { id: '1', name: 'HQ', latitude: 37.7749, longitude: -122.4194, radiusMeters: 150 },
    ]);
    expect(checkOutside.allowed).toBe(false);
    expect(checkOutside.distanceMeters).toBeGreaterThan(150);
  });
});

describe('Attendance geofencing endpoints', () => {
  it('rejects mocked GPS locations and low-accuracy readings', async () => {
    const mockedRes = await request(app)
      .post('/api/attendance/clock-in')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ latitude: 37.7749, longitude: -122.4194, isMocked: true });

    expect(mockedRes.status).toBe(403);
    expect(mockedRes.body.error).toMatch(/Mocked/i);

    const lowAccRes = await request(app)
      .post('/api/attendance/clock-in')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ latitude: 37.7749, longitude: -122.4194, accuracyMeters: 120 });

    expect(lowAccRes.status).toBe(400);
    expect(lowAccRes.body.error).toMatch(/accuracy too low/i);
  });

  it('rejects clock-in outside office geofence with 403', async () => {
    const res = await request(app)
      .post('/api/attendance/clock-in')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ latitude: 37.8, longitude: -122.42 });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/Outside office geofence/i);
    expect(res.body.distanceMeters).toBeGreaterThan(150);
  });

  it('allows clock-in and clock-out inside office geofence', async () => {
    const clockIn = await request(app)
      .post('/api/attendance/clock-in')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ latitude: 37.77495, longitude: -122.4194 });

    expect(clockIn.status).toBe(201);
    expect(clockIn.body.record.officeId).toBe(hqOfficeId);

    const clockOut = await request(app)
      .post('/api/attendance/clock-out')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ latitude: 37.7749, longitude: -122.4194 });

    expect(clockOut.status).toBe(200);
    expect(clockOut.body.record.totalMinutes).toBeGreaterThanOrEqual(1);

    const recordId = clockOut.body.record.id;

    // Employee cannot verify their own attendance
    const empVerify = await request(app)
      .patch(`/api/attendance/${recordId}/verify`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ status: 'VERIFIED' });
    expect(empVerify.status).toBe(403);

    // Manager can verify direct report's attendance as second-step confirmation
    const managerVerify = await request(app)
      .patch(`/api/attendance/${recordId}/verify`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ status: 'VERIFIED', verificationNote: 'Confirmed in office' });
    expect(managerVerify.status).toBe(200);
    expect(managerVerify.body.record.verificationStatus).toBe('VERIFIED');
    expect(managerVerify.body.record.verifiedBy.name).toBe('Test Manager');
  });
});

describe('Dynamic Roles & Leave Types', () => {
  it('allows admin to create a custom role on the fly', async () => {
    const res = await request(app)
      .post('/api/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'HR_COORDINATOR',
        description: 'Can manage employees and view reports',
        permissions: ['canManageEmployees', 'canViewAllReports'],
      });

    expect(res.status).toBe(201);
    expect(res.body.role.name).toBe('HR_COORDINATOR');
    expect(res.body.role.permissions).toContain('canViewAllReports');
  });

  it('allows admin to create a leave type on the fly and auto-allocate balances', async () => {
    const createType = await request(app)
      .post('/api/leave-types')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'WFH',
        name: 'Work From Home',
        defaultAnnualDays: 12,
        isPaid: true,
        requiresApproval: true,
        allocateToExistingEmployees: true,
      });

    expect(createType.status).toBe(201);
    expect(createType.body.leaveType.code).toBe('WFH');

    const balances = await request(app)
      .get('/api/leaves/balances/me')
      .set('Authorization', `Bearer ${empToken}`);

    expect(balances.status).toBe(200);
    const wfhBalance = balances.body.balances.find((b: { code: string }) => b.code === 'WFH');
    expect(wfhBalance).toBeDefined();
    expect(wfhBalance.remainingDays).toBe(12);
  });

  it('supports leave submission, manager approval, and balance deduction', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const apply = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        leaveTypeId: annualLeaveTypeId,
        startDate: today,
        endDate: today,
        reason: 'Personal errand',
      });

    expect(apply.status).toBe(201);
    const leaveId = apply.body.leaveRequest.id;

    const review = await request(app)
      .patch(`/api/leaves/${leaveId}/review`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ decision: 'APPROVED', reviewComment: 'Approved' });

    expect(review.status).toBe(200);
    expect(review.body.leaveRequest.status).toBe('APPROVED');

    const balances = await request(app)
      .get('/api/leaves/balances/me')
      .set('Authorization', `Bearer ${empToken}`);

    const annualBal = balances.body.balances.find((b: { code: string }) => b.code === 'ANNUAL');
    expect(annualBal.usedDays).toBe(1);
    expect(annualBal.remainingDays).toBe(14);
  });

  it('provides admin attendance summary report and CSV export', async () => {
    const jsonRes = await request(app)
      .get('/api/reports/attendance')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(jsonRes.status).toBe(200);
    expect(Array.isArray(jsonRes.body.summary)).toBe(true);
    expect(jsonRes.body.summary.length).toBeGreaterThanOrEqual(3);

    const csvRes = await request(app)
      .get('/api/reports/attendance/csv')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Employee Code,Name,Department');
  });
});

describe('IT & Office Asset Tracking', () => {
  it('supports equipment checkout/return, serial/QR audit, and consumable low-stock alerts', async () => {
    const createRes = await request(app)
      .post('/api/assets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        assetTag: 'IT-TEST-101',
        serialNumber: 'SN-TEST-101',
        name: 'ThinkPad X1 Carbon',
        category: 'LAPTOP',
        brandModel: 'Gen 12',
        condition: 'NEW',
        officeId: hqOfficeId,
      });

    expect(createRes.status).toBe(201);
    const assetId = createRes.body.asset.id;

    // Lookup employee id
    const empMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${empToken}`);
    const empId = empMe.body.user.id;

    // Checkout to employee
    const checkoutRes = await request(app)
      .post(`/api/assets/${assetId}/checkout`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ userId: empId, condition: 'NEW', notes: 'Onboarding' });
    expect(checkoutRes.status).toBe(200);
    expect(checkoutRes.body.asset.status).toBe('CHECKED_OUT');
    expect(checkoutRes.body.asset.assignedTo.id).toBe(empId);

    // Employee sees asset on /me
    const myAssets = await request(app)
      .get('/api/assets/me')
      .set('Authorization', `Bearer ${empToken}`);
    expect(myAssets.status).toBe(200);
    expect(myAssets.body.assets.some((a: { id: string }) => a.id === assetId)).toBe(true);

    // Serial/QR lookup & audit
    const lookupRes = await request(app)
      .get('/api/assets/lookup/SN-TEST-101')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(lookupRes.status).toBe(200);
    expect(lookupRes.body.asset.assetTag).toBe('IT-TEST-101');

    const auditRes = await request(app)
      .post(`/api/assets/${assetId}/audit`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scannedCode: 'SN-TEST-101', auditStatus: 'VERIFIED' });
    expect(auditRes.status).toBe(201);
    expect(auditRes.body.audit.auditStatus).toBe('VERIFIED');

    // Return asset
    const returnRes = await request(app)
      .post(`/api/assets/${assetId}/return`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ condition: 'GOOD', nextStatus: 'AVAILABLE' });
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.asset.status).toBe('AVAILABLE');

    // Consumable low-stock alert workflow
    const conRes = await request(app)
      .post('/api/assets/consumables')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'CON-HDMI-99',
        name: 'HDMI 2.1 Cable',
        category: 'CABLES',
        quantityOnHand: 6,
        minThreshold: 5,
        unit: 'pcs',
      });
    expect(conRes.status).toBe(201);
    expect(conRes.body.item.isLowStock).toBe(false);
    const conId = conRes.body.item.id;

    const issueRes = await request(app)
      .post(`/api/assets/consumables/${conId}/adjust`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ delta: -2, reason: 'Issued to conference room' });
    expect(issueRes.status).toBe(200);
    expect(issueRes.body.item.quantityOnHand).toBe(4);
    expect(issueRes.body.item.isLowStock).toBe(true);
  });

  it('supports first-login password change, OTP login, and forgot password reset', async () => {
    const rolesRes = await request(app)
      .get('/api/roles')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(rolesRes.status).toBe(200);
    const empRole = rolesRes.body.roles.find((r: { name: string }) => r.name === 'EMPLOYEE');
    expect(empRole).toBeTruthy();

    // Admin creates a new employee -> mustChangePassword should be true
    const createRes = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        employeeCode: 'EMP-OTP-1',
        name: 'OTP Test User',
        email: 'otp.user@kinetix.local',
        roleId: empRole.id,
        department: 'Engineering',
      });
    expect(createRes.status).toBe(201);

    // First login returns mustChangePassword: true
    const firstLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'otp.user@kinetix.local', password: 'Password123!' });
    expect(firstLoginRes.status).toBe(200);
    expect(firstLoginRes.body.user.mustChangePassword).toBe(true);
    const firstToken = firstLoginRes.body.token;

    // First-login password change works without currentPassword and clears mustChangePassword
    const changeRes = await request(app)
      .post('/api/auth/password/change')
      .set('Authorization', `Bearer ${firstToken}`)
      .send({ newPassword: 'NewSecurePassword1!' });
    expect(changeRes.status).toBe(200);
    expect(changeRes.body.user.mustChangePassword).toBe(false);

    // Subsequent voluntary change requires currentPassword
    const missingCurrentRes = await request(app)
      .post('/api/auth/password/change')
      .set('Authorization', `Bearer ${firstToken}`)
      .send({ newPassword: 'AnotherPassword2!' });
    expect(missingCurrentRes.status).toBe(400);

    // OTP Login flow
    const spy = vi.spyOn(mailer, 'sendOtpEmail').mockResolvedValue(undefined);
    const otpReqRes = await request(app)
      .post('/api/auth/otp/request')
      .send({ email: 'otp.user@kinetix.local', purpose: 'LOGIN' });
    expect(otpReqRes.status).toBe(200);
    expect(spy).toHaveBeenCalledTimes(1);
    const loginOtp = spy.mock.calls[0][0].otp;

    // Cooldown prevents immediate second request
    const cooldownRes = await request(app)
      .post('/api/auth/otp/request')
      .send({ email: 'otp.user@kinetix.local', purpose: 'LOGIN' });
    expect(cooldownRes.status).toBe(429);

    // Wrong OTP fails
    const badOtpRes = await request(app)
      .post('/api/auth/otp/login')
      .send({ email: 'otp.user@kinetix.local', otp: '000000' });
    expect(badOtpRes.status).toBe(400);

    // Valid OTP signs in
    const goodOtpRes = await request(app)
      .post('/api/auth/otp/login')
      .send({ email: 'otp.user@kinetix.local', otp: loginOtp });
    expect(goodOtpRes.status).toBe(200);
    expect(goodOtpRes.body.token).toBeTruthy();
    expect(goodOtpRes.body.user.email).toBe('otp.user@kinetix.local');

    // Forgot Password flow
    spy.mockClear();
    const resetReqRes = await request(app)
      .post('/api/auth/otp/request')
      .send({ email: 'otp.user@kinetix.local', purpose: 'RESET_PASSWORD' });
    expect(resetReqRes.status).toBe(200);
    expect(spy).toHaveBeenCalledTimes(1);
    const resetOtp = spy.mock.calls[0][0].otp;
    spy.mockRestore();

    const resetRes = await request(app)
      .post('/api/auth/password/reset')
      .send({
        email: 'otp.user@kinetix.local',
        otp: resetOtp,
        newPassword: 'ResetPassword99!',
      });
    expect(resetRes.status).toBe(200);

    // Login with new password succeeds
    const postResetLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'otp.user@kinetix.local', password: 'ResetPassword99!' });
    expect(postResetLogin.status).toBe(200);
    expect(postResetLogin.body.user.mustChangePassword).toBe(false);
  });
});
