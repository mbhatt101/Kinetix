import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  CheckSquare,
  FileSpreadsheet,
  KeyRound,
  Laptop,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  Shield,
  ShieldCheck,
  Smartphone,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PermissionKey } from '../types';
import { ChangePasswordModal } from './ChangePasswordModal';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  permission?: PermissionKey;
}

export function Layout() {
  const { user, logout, hasPermission, attendanceNotice, dismissAttendanceNotice } = useAuth();
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  const navItems: NavItem[] = [
    { to: '/', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { to: '/attendance', label: 'My Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
    { to: '/leaves', label: 'My Leaves', icon: <CalendarPlus className="w-4 h-4" /> },
    { to: '/leave-calendar', label: 'Leave Calendar', icon: <CalendarDays className="w-4 h-4" /> },
    { to: '/my-assets', label: 'My Assets', icon: <Laptop className="w-4 h-4" /> },
    {
      to: '/approvals',
      label: 'Team Approvals',
      icon: <CheckSquare className="w-4 h-4" />,
      permission: 'canApproveLeaves',
    },
    {
      to: '/verify-attendance',
      label: 'Verify Attendance',
      icon: <ShieldCheck className="w-4 h-4" />,
      permission: 'canVerifyAttendance',
    },
    {
      to: '/admin/employees',
      label: 'Employees',
      icon: <Users className="w-4 h-4" />,
      permission: 'canManageEmployees',
    },
    {
      to: '/admin/roles',
      label: 'Roles & Permissions',
      icon: <Shield className="w-4 h-4" />,
      permission: 'canManageRoles',
    },
    {
      to: '/admin/leave-types',
      label: 'Leave Types',
      icon: <Tag className="w-4 h-4" />,
      permission: 'canManageLeaveTypes',
    },
    {
      to: '/admin/offices',
      label: 'Office Geofences',
      icon: <MapPin className="w-4 h-4" />,
      permission: 'canManageOffices',
    },
    {
      to: '/admin/reports',
      label: 'HR Reports',
      icon: <FileSpreadsheet className="w-4 h-4" />,
      permission: 'canViewAllReports',
    },
    {
      to: '/admin/assets',
      label: 'IT & Office Assets',
      icon: <Package className="w-4 h-4" />,
      permission: 'canManageAssets',
    },
  ];

  const visibleNav = navItems.filter((item) => !item.permission || hasPermission(item.permission));

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col shrink-0">
        <div className="p-5 border-b border-slate-800 flex items-center gap-3">
          <img src="/icon.png" alt="Kinetix HR" className="w-9 h-9 rounded-lg shrink-0" />
          <div>
            <div className="text-lg font-bold tracking-tight text-white">Kinetix HR</div>
            <div className="text-xs text-slate-400 mt-0.5">Geolocation Attendance & HR</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="text-sm font-medium text-white truncate">{user?.name}</div>
          <div className="text-xs text-slate-400 truncate">
            {user?.roleName} · {user?.department}
          </div>
          <button
            onClick={() => setShowChangePassword(true)}
            className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800/70 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Change Password
          </button>
          <button
            onClick={handleSignOut}
            disabled={signingOut}
            className="mt-2 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {signingOut ? 'Signing Out...' : 'Sign Out'}
          </button>
        </div>
      </aside>

      <main className="flex-1 p-6 md:p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          {attendanceNotice && attendanceNotice.type !== 'AT_OFFICE_USE_MOBILE' && (
            <div
              className={`mb-6 flex items-start justify-between gap-3 rounded-xl border p-4 text-sm ${
                attendanceNotice.type === 'WFH_CLOCKED_IN'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {attendanceNotice.type === 'WFH_CLOCKED_IN' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <span>{attendanceNotice.message}</span>
              </div>
              <button
                type="button"
                onClick={dismissAttendanceNotice}
                className="p-1 rounded-md hover:bg-black/5 cursor-pointer"
                aria-label="Dismiss notice"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <Outlet />
        </div>
      </main>

      {attendanceNotice?.type === 'AT_OFFICE_USE_MOBILE' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Use Mobile App to Clock In</h2>
                <p className="text-xs text-slate-500">
                  Office location detected{attendanceNotice.officeName ? `: ${attendanceNotice.officeName}` : ''}
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              {attendanceNotice.message}
            </p>
            <button
              type="button"
              onClick={dismissAttendanceNotice}
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {showChangePassword && (
        <ChangePasswordModal onClose={() => setShowChangePassword(false)} />
      )}
    </div>
  );
}
