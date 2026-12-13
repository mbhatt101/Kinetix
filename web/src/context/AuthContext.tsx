import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getToken, setToken } from '../api/client';
import { PermissionKey, User } from '../types';

export type OtpPurpose = 'LOGIN' | 'RESET_PASSWORD';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  requestOtp: (email: string, purpose: OtpPurpose) => Promise<string>;
  loginWithOtp: (email: string, otp: string) => Promise<void>;
  resetPassword: (email: string, otp: string, newPassword: string) => Promise<string>;
  changePassword: (newPassword: string, currentPassword?: string) => Promise<void>;
  logout: () => void;
  hasPermission: (perm: PermissionKey) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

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

  const logout = () => {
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
