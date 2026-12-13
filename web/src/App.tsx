import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { MyAttendancePage } from './pages/MyAttendancePage';
import { LeavesPage } from './pages/LeavesPage';
import { LeaveCalendarPage } from './pages/LeaveCalendarPage';
import { ManagerApprovalsPage } from './pages/ManagerApprovalsPage';
import { AttendanceVerificationPage } from './pages/AttendanceVerificationPage';
import { AdminEmployeesPage } from './pages/AdminEmployeesPage';
import { AdminRolesPage } from './pages/AdminRolesPage';
import { AdminLeaveTypesPage } from './pages/AdminLeaveTypesPage';
import { AdminOfficesPage } from './pages/AdminOfficesPage';
import { AdminReportsPage } from './pages/AdminReportsPage';
import { MyAssetsPage } from './pages/MyAssetsPage';
import { AdminAssetsPage } from './pages/AdminAssetsPage';
import { PermissionKey } from './types';

function ProtectedRoute({
  children,
  permission,
}: {
  children: React.ReactNode;
  permission?: PermissionKey;
}) {
  const { user, loading, hasPermission } = useAuth();
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Loading...</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.mustChangePassword) {
    return <ChangePasswordModal forced />;
  }
  if (permission && !hasPermission(permission)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<DashboardPage />} />
            <Route path="/attendance" element={<MyAttendancePage />} />
            <Route path="/leaves" element={<LeavesPage />} />
            <Route path="/leave-calendar" element={<LeaveCalendarPage />} />
            <Route path="/my-assets" element={<MyAssetsPage />} />
            <Route
              path="/approvals"
              element={
                <ProtectedRoute permission="canApproveLeaves">
                  <ManagerApprovalsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/verify-attendance"
              element={
                <ProtectedRoute permission="canVerifyAttendance">
                  <AttendanceVerificationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/employees"
              element={
                <ProtectedRoute permission="canManageEmployees">
                  <AdminEmployeesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/roles"
              element={
                <ProtectedRoute permission="canManageRoles">
                  <AdminRolesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/leave-types"
              element={
                <ProtectedRoute permission="canManageLeaveTypes">
                  <AdminLeaveTypesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/offices"
              element={
                <ProtectedRoute permission="canManageOffices">
                  <AdminOfficesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute permission="canViewAllReports">
                  <AdminReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/assets"
              element={
                <ProtectedRoute permission="canManageAssets">
                  <AdminAssetsPage />
                </ProtectedRoute>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
