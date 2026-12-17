import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getToken, setToken } from '../api/client';
import { AttendanceRecord, PermissionKey, User } from '../types';
import { getBrowserLocation, isDesktopBrowser } from '../utils/device';

export type OtpPurpose = 'LOGIN' | 'RESET_PASSWORD';

export interface AttendanceNotice {
  type:
    | 'WFH_CLOCKED_IN'
    | 'AT_OFFICE_USE_MOBILE'
    | 'MOBILE_BROWSER'
    | 'LOCATION_UNAVAILABLE'
    | 'ACCURACY_TOO_LOW';
  message: string;
  officeName?: string;
}

interface WebClockInResponse {
  action: 'CLOCKED_IN_WFH' | 'USE_MOBILE_APP' | 'ALREADY_CLOCKED_IN' | 'ALREADY_COMPLETED';
  office?: { id: string; name: string; radiusMeters: number };
  alreadyClockedIn?: boolean;
  record?: AttendanceRecord;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  attendanceNotice: AttendanceNotice | null;
  dismissAttendanceNotice: () => void;
  login: (email: string, password: string) => Promise<void>;
  requestOtp: (email: string, purpose: OtpPurpose) => Promise<string>;
  loginWithOtp: (email: string, otp: string) => Promise<void>;
  resetPassword: (email: string, otp: string, newPassword: string) => Promise<string>;
  changePassword: (newPassword: string, currentPassword?: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (perm: PermissionKey) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [attendanceNotice, setAttendanceNotice] = useState<AttendanceNotice | null>(null);

  const dismissAttendanceNotice = () => setAttendanceNotice(null);

  const evaluateWebLoginAttendance = async (loggedInUser: User) => {
    if (!loggedInUser.permissions.includes('canClockAttendance')) {
      return;
    }

    if (!isDesktopBrowser()) {
      try {
        const today = await apiFetch<{ activeShift: AttendanceRecord | null; records: AttendanceRecord[] }>(
          '/api/attendance/today'
        );
        if (today.records.length === 0) {
          setAttendanceNotice({
            type: 'MOBILE_BROWSER',
            message:
              'You are signed in from a mobile browser. Please use the Kinetix mobile app to clock in for today.',
          });
        }
      } catch {
        // Non-blocking informational check
      }
      return;
    }

    const coords = await getBrowserLocation();
    if (!coords) {
      setAttendanceNotice({
        type: 'LOCATION_UNAVAILABLE',
        message:
          'Location access is required to record Work From Home (WFH) attendance. Please enable location permissions and sign in again.',
      });
      return;
    }

    try {
      const res = await apiFetch<WebClockInResponse>('/api/attendance/web-clock-in', {
        method: 'POST',
        body: JSON.stringify(coords),
      });

      if (res.action === 'CLOCKED_IN_WFH') {
        setAttendanceNotice({
          type: 'WFH_CLOCKED_IN',
          message:
            'Work From Home detected: you have been automatically clocked in for today. Signing out will automatically clock you out.',
        });
      } else if (res.action === 'USE_MOBILE_APP' && !res.alreadyClockedIn) {
        setAttendanceNotice({
          type: 'AT_OFFICE_USE_MOBILE',
          officeName: res.office?.name,
          message: `Your location matches ${res.office?.name ?? 'an office location'}. Please clock in using the Kinetix mobile app.`,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to verify location for attendance';
      setAttendanceNotice({
        type: 'ACCURACY_TOO_LOW',
        message: msg,
      });
    }
  };

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiFetch<{ user: User }>('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(res.token);
    setUser(res.user);
    await evaluateWebLoginAttendance(res.user);
  };

  const requestOtp = async (email: string, purpose: OtpPurpose) => {
    const res = await apiFetch<{ message: string }>('/api/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ email, purpose }),
    });
    return res.message;
  };

  const loginWithOtp = async (email: string, otp: string) => {
    const res = await apiFetch<{ token: string; user: User }>('/api/auth/otp/login', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    });
    setToken(res.token);
    setUser(res.user);
    await evaluateWebLoginAttendance(res.user);
  };

  const resetPassword = async (email: string, otp: string, newPassword: string) => {
    const res = await apiFetch<{ message: string }>('/api/auth/password/reset', {
      method: 'POST',
      body: JSON.stringify({ email, otp, newPassword }),
    });
    return res.message;
  };

  const changePassword = async (newPassword: string, currentPassword?: string) => {
    const res = await apiFetch<{ user: User }>('/api/auth/password/change', {
      method: 'POST',
      body: JSON.stringify({ newPassword, currentPassword }),
    });
    setUser(res.user);
  };

  const logout = async () => {
    if (user?.permissions.includes('canClockAttendance') && isDesktopBrowser()) {
      try {
        const coords = await getBrowserLocation(3000);
        await apiFetch('/api/attendance/web-clock-out', {
          method: 'POST',
          body: JSON.stringify(coords ?? {}),
        });
      } catch {
        // Do not block sign out if clock-out request fails
      }
    }
    setAttendanceNotice(null);
    setToken(null);
    setUser(null);
  };

  const hasPermission = (perm: PermissionKey) => {
    return Boolean(user?.permissions.includes(perm));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        attendanceNotice,
        dismissAttendanceNotice,
        login,
        requestOtp,
        loginWithOtp,
        resetPassword,
        changePassword,
        logout,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
