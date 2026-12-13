import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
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
  Tag,
  Users,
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
  const { user, logout, hasPermission } = useAuth();
  const [showChangePassword, setShowChangePassword] = useState(false);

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
            onClick={logout}
            className="mt-2 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-6 md:p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          <Outlet />
        </div>
      </main>

      {showChangePassword && (
        <ChangePasswordModal onClose={() => setShowChangePassword(false)} />
      )}
    </div>
  );
}
