import React, { createContext, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const THEME_KEY = 'kinetix_mobile_dark_mode';

export interface ThemeColors {
  bg: string;
  loginBg: string;
  card: string;
  border: string;
  inputBorder: string;
  inputBg: string;
  text: string;
  textSecondary: string;
  muted: string;
  placeholder: string;
  pillBg: string;
  accent: string;
  accentText: string;
  badgeInBg: string;
  badgeInText: string;
  badgeOutBg: string;
  badgeOutText: string;
  errorBg: string;
  errorText: string;
  successBg: string;
  successText: string;
  danger: string;
}

const LIGHT_COLORS: ThemeColors = {
  bg: '#f8fafc',
  loginBg: '#f1f5f9',
  card: '#ffffff',
  border: '#e2e8f0',
  inputBorder: '#cbd5e1',
  inputBg: '#ffffff',
  text: '#0f172a',
  textSecondary: '#334155',
  muted: '#64748b',
  placeholder: '#94a3b8',
  pillBg: '#f1f5f9',
  accent: '#4f46e5',
  accentText: '#ffffff',
  badgeInBg: '#dcfce7',
  badgeInText: '#166534',
  badgeOutBg: '#fee2e2',
  badgeOutText: '#991b1b',
  errorBg: '#fef2f2',
  errorText: '#b91c1c',
  successBg: '#ecfdf5',
  successText: '#047857',
  danger: '#dc2626',
};

const DARK_COLORS: ThemeColors = {
  bg: '#0f172a',
  loginBg: '#0f172a',
  card: '#1e293b',
  border: '#334155',
  inputBorder: '#475569',
  inputBg: '#0f172a',
  text: '#f8fafc',
  textSecondary: '#cbd5e1',
  muted: '#94a3b8',
  placeholder: '#64748b',
  pillBg: '#334155',
  accent: '#6366f1',
  accentText: '#ffffff',
  badgeInBg: '#14532d',
  badgeInText: '#bbf7d0',
  badgeOutBg: '#7f1d1d',
  badgeOutText: '#fecaca',
  errorBg: '#450a0a',
  errorText: '#fca5a5',
  successBg: '#064e3b',
  successText: '#6ee7b7',
  danger: '#ef4444',
};

interface ThemeContextValue {
  isDark: boolean;
  colors: ThemeColors;
  setDarkMode: (enabled: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  isDark: false,
  colors: LIGHT_COLORS,
  setDarkMode: () => {},
});

async function loadStoredTheme(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return typeof localStorage !== 'undefined' && localStorage.getItem(THEME_KEY) === 'dark';
  }
  const value = await SecureStore.getItemAsync(THEME_KEY);
  return value === 'dark';
}

async function saveStoredTheme(isDark: boolean): Promise<void> {
  const value = isDark ? 'dark' : 'light';
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(THEME_KEY, value);
    }
    return;
  }
  await SecureStore.setItemAsync(THEME_KEY, value);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    loadStoredTheme()
      .then(setIsDark)
      .catch(() => {});
  }, []);

  const setDarkMode = (enabled: boolean) => {
    setIsDark(enabled);
    saveStoredTheme(enabled).catch(() => {});
  };

  return (
    <ThemeContext.Provider
      value={{
        isDark,
        colors: isDark ? DARK_COLORS : LIGHT_COLORS,
        setDarkMode,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
