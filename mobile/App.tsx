import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { getStoredToken, mobileApi, setStoredToken } from './src/services/api';
import { startWatchMonitor, stopWatchMonitor } from './src/services/watchBeacon';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { LoginScreen, MobileUser } from './src/screens/LoginScreen';
import { ChangePasswordScreen } from './src/screens/ChangePasswordScreen';
import { AttendanceScreen } from './src/screens/AttendanceScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { LeavesScreen } from './src/screens/LeavesScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

type TabKey = 'attendance' | 'history' | 'leaves' | 'settings';

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function AppContent() {
  const { isDark, colors } = useTheme();
  const [user, setUser] = useState<MobileUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<TabKey>('attendance');

  useEffect(() => {
    getStoredToken()
      .then(async (token) => {
        if (!token) return;
        const res = await mobileApi<{ user: MobileUser }>('/api/auth/me');
        setUser(res.user);
      })
      .catch(() => setStoredToken(null))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (user && !user.mustChangePassword) {
      startWatchMonitor().catch(() => {});
    } else {
      stopWatchMonitor();
    }
  }, [user]);

  const logout = async () => {
    stopWatchMonitor();
    await setStoredToken(null);
    setUser(null);
  };

  if (checking) {
    return (
      <SafeAreaView
        style={[styles.center, { backgroundColor: colors.bg }]}
        edges={['top', 'bottom', 'left', 'right']}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Text style={{ color: colors.text }}>Loading Kinetix...</Text>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView
        style={[styles.flex, { backgroundColor: colors.loginBg }]}
        edges={['top', 'bottom', 'left', 'right']}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <LoginScreen onSuccess={setUser} />
      </SafeAreaView>
    );
  }

  if (user.mustChangePassword) {
    return (
      <SafeAreaView
        style={[styles.flex, { backgroundColor: colors.loginBg }]}
        edges={['top', 'bottom', 'left', 'right']}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ChangePasswordScreen forced user={user} onSuccess={setUser} onLogout={logout} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.flex, { backgroundColor: colors.bg }]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{user.name}</Text>
          <Text style={[styles.headerSub, { color: colors.muted }]}>
            {user.employeeCode} · {user.roleName}
          </Text>
        </View>
        <TouchableOpacity
          onPress={logout}
          style={[styles.logoutBtn, { backgroundColor: colors.pillBg }]}
        >
          <Text style={[styles.logoutText, { color: colors.textSecondary }]}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.flex, { backgroundColor: colors.bg }]}>
        {tab === 'attendance' && <AttendanceScreen />}
        {tab === 'history' && <HistoryScreen />}
        {tab === 'leaves' && <LeavesScreen />}
        {tab === 'settings' && (
          <SettingsScreen user={user} onUserUpdate={setUser} onLogout={logout} />
        )}
      </View>

      <View style={[styles.tabBar, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        {(
          [
            { key: 'attendance', label: 'Clock In/Out' },
            { key: 'history', label: 'History' },
            { key: 'leaves', label: 'Leaves' },
            { key: 'settings', label: 'Settings' },
          ] as { key: TabKey; label: string }[]
        ).map((item) => (
          <TouchableOpacity
            key={item.key}
            style={[
              styles.tabItem,
              tab === item.key && [styles.tabItemActive, { borderTopColor: colors.accent }],
            ]}
            onPress={() => setTab(item.key)}
          >
            <Text
              style={[
                styles.tabText,
                { color: colors.muted },
                tab === item.key && { color: colors.accent },
              ]}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  headerSub: { fontSize: 12, color: '#64748b' },
  logoutBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#f1f5f9' },
  logoutText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  tabItem: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabItemActive: { borderTopWidth: 2, borderTopColor: '#4f46e5' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#64748b' },
  tabTextActive: { color: '#4f46e5' },
});
