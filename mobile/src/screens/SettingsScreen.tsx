import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { MobileUser } from './LoginScreen';
import { ChangePasswordScreen } from './ChangePasswordScreen';
import {
  AttendanceMode,
  DiscoveredWatch,
  fetchMyWatchBeacons,
  getAttendanceMode,
  removeWatchBeacon,
  scanNearbyWatches,
  setAttendanceMode,
  startWatchMonitor,
  stopWatchMonitor,
  verifyAndSaveWatch,
  WatchBeacon,
} from '../services/watchBeacon';

export function SettingsScreen({
  user,
  onUserUpdate,
  onLogout,
}: {
  user: MobileUser;
  onUserUpdate: (updated: MobileUser) => void;
  onLogout: () => void;
}) {
  const { isDark, colors, setDarkMode } = useTheme();
  const isAdmin =
    user.roleName.toUpperCase() === 'ADMIN' || user.permissions.includes('canManageOffices');
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [attendanceMode, setModeState] = useState<AttendanceMode>('MANUAL');
  const [watches, setWatches] = useState<WatchBeacon[]>([]);
  const [scanning, setScanning] = useState(false);
  const [discovered, setDiscovered] = useState<DiscoveredWatch[]>([]);
  const [watchMsg, setWatchMsg] = useState('');
  const [watchErr, setWatchErr] = useState('');
  const [shareOfficeWatch, setShareOfficeWatch] = useState(true);

  useEffect(() => {
    getAttendanceMode().then(setModeState).catch(() => {});
    fetchMyWatchBeacons().then(setWatches).catch(() => {});
  }, []);

  const handleToggleMode = async (enabled: boolean) => {
    setWatchErr('');
    setWatchMsg('');
    const next: AttendanceMode = enabled ? 'AUTO_BEACON' : 'MANUAL';
    await setAttendanceMode(next);
    setModeState(next);
    if (next === 'AUTO_BEACON') {
      await startWatchMonitor(
        (res) => setWatchMsg(`Auto ${res.action === 'CLOCK_IN' ? 'Clock-In' : 'Clock-Out'} recorded.`),
        (err) => setWatchErr(err)
      );
    } else {
      stopWatchMonitor();
    }
  };

  const handleScanWatch = async () => {
    setWatchErr('');
    setWatchMsg('');
    setDiscovered([]);
    setScanning(true);
    try {
      const found = await scanNearbyWatches(10000);
      setDiscovered(found);
      if (found.length === 0) {
        setWatchErr('No BLE watches found nearby. Ensure Noise ColorFit Pro 2 is on and not actively connected to NoiseFit.');
      }
    } catch (err) {
      setWatchErr(err instanceof Error ? err.message : 'Scan failed');
    } finally {
      setScanning(false);
    }
  };

  const handleSelectWatch = async (item: DiscoveredWatch) => {
    setWatchErr('');
    setWatchMsg('');
    try {
      const saved = await verifyAndSaveWatch(item, { isShared: shareOfficeWatch });
      setWatches([saved]);
      setDiscovered([]);
      setWatchMsg(`Verified ${saved.label} and saved to database.`);
      if (attendanceMode === 'AUTO_BEACON') {
        stopWatchMonitor();
        await startWatchMonitor();
      }
    } catch (err) {
      setWatchErr(err instanceof Error ? err.message : 'Verification failed');
    }
  };

  const handleRemoveWatch = async (id: string) => {
    setWatchErr('');
    setWatchMsg('');
    try {
      await removeWatchBeacon(id);
      setWatches((prev) => prev.filter((w) => w.id !== id));
      stopWatchMonitor();
      setWatchMsg('Watch removed.');
    } catch (err) {
      setWatchErr(err instanceof Error ? err.message : 'Failed to remove watch');
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
    >
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Appearance</Text>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Dark Mode</Text>
            <Text style={[styles.settingSub, { color: colors.muted }]}>
              Use dark colors across the app
            </Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={setDarkMode}
            trackColor={{ false: '#cbd5e1', true: colors.accent }}
            thumbColor="#ffffff"
          />
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Attendance Automation</Text>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Auto Smartwatch Beacon</Text>
            <Text style={[styles.settingSub, { color: colors.muted }]}>
              First watch signal = Clock-In, last signal = Clock-Out
            </Text>
          </View>
          <Switch
            value={attendanceMode === 'AUTO_BEACON'}
            onValueChange={handleToggleMode}
            trackColor={{ false: '#cbd5e1', true: colors.accent }}
            thumbColor="#ffffff"
          />
        </View>

        {isAdmin ? (
          <View style={[styles.row, { marginTop: 12 }]}>
            <View style={styles.rowText}>
              <Text style={[styles.settingLabel, { color: colors.text }]}>Shared Office Watch</Text>
              <Text style={[styles.settingSub, { color: colors.muted }]}>
                Allow multiple employees&apos; phones to use this watch beacon
              </Text>
            </View>
            <Switch
              value={shareOfficeWatch}
              onValueChange={setShareOfficeWatch}
              trackColor={{ false: '#cbd5e1', true: colors.accent }}
              thumbColor="#ffffff"
            />
          </View>
        ) : null}

        {watches.map((w) => (
          <View key={w.id} style={[styles.watchBox, { borderColor: colors.border }]}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>
              {w.label} {w.isVerified ? '· Verified' : ''} {w.isShared ? '· Shared Office' : ''}
            </Text>
            <Text style={[styles.settingSub, { color: colors.muted }]}>
              ID: {w.macAddress || w.peripheralUuid || 'N/A'} (Min RSSI: {w.rssiThreshold} dBm)
            </Text>
            {isAdmin ? (
              <TouchableOpacity onPress={() => handleRemoveWatch(w.id)} style={{ marginTop: 6 }}>
                <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '600' }}>
                  Remove Watch
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ))}

        {isAdmin ? (
          <TouchableOpacity
            style={[styles.scanButton, { borderColor: colors.accent }]}
            onPress={handleScanWatch}
            disabled={scanning}
          >
            {scanning ? (
              <ActivityIndicator color={colors.accent} />
            ) : (
              <Text style={[styles.changePasswordText, { color: colors.accent }]}>
                Scan & Verify Noise Watch
              </Text>
            )}
          </TouchableOpacity>
        ) : watches.length === 0 ? (
          <Text style={[styles.settingSub, { color: colors.muted, marginTop: 10 }]}>
            No office watch beacon registered yet. Ask an Admin to scan &amp; verify the watch.
          </Text>
        ) : null}

        {discovered.map((d) => (
          <TouchableOpacity
            key={d.id}
            style={[styles.watchBox, { borderColor: colors.border }]}
            onPress={() => handleSelectWatch(d)}
          >
            <Text style={[styles.settingLabel, { color: colors.text }]}>{d.name}</Text>
            <Text style={[styles.settingSub, { color: colors.muted }]}>
              {d.macAddress || d.peripheralUuid} · RSSI {d.rssi} dBm · Tap to verify
            </Text>
          </TouchableOpacity>
        ))}

        {watchErr ? <Text style={{ color: colors.danger, fontSize: 12, marginTop: 8 }}>{watchErr}</Text> : null}
        {watchMsg ? <Text style={{ color: colors.accent, fontSize: 12, marginTop: 8 }}>{watchMsg}</Text> : null}
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Account</Text>
        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: colors.muted }]}>Name</Text>
          <Text style={[styles.infoValue, { color: colors.text }]}>{user.name}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: colors.muted }]}>Employee ID</Text>
          <Text style={[styles.infoValue, { color: colors.text }]}>{user.employeeCode}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: colors.muted }]}>Email</Text>
          <Text style={[styles.infoValue, { color: colors.text }]}>{user.email}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: colors.muted }]}>Department</Text>
          <Text style={[styles.infoValue, { color: colors.text }]}>{user.department}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: colors.muted }]}>Role</Text>
          <Text style={[styles.infoValue, { color: colors.text }]}>{user.roleName}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={[
          styles.changePasswordButton,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
        onPress={() => setShowChangePassword(true)}
      >
        <Text style={[styles.changePasswordText, { color: colors.accent }]}>Change Password</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.logoutButton, { backgroundColor: colors.danger }]}
        onPress={onLogout}
      >
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>

      <Modal
        visible={showChangePassword}
        animationType="slide"
        onRequestClose={() => setShowChangePassword(false)}
      >
        <ChangePasswordScreen
          user={user}
          onSuccess={(updated) => {
            onUserUpdate(updated);
            setShowChangePassword(false);
          }}
          onCancel={() => setShowChangePassword(false)}
        />
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 16 },
  card: {
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowText: { flex: 1 },
  settingLabel: { fontSize: 15, fontWeight: '600' },
  settingSub: { fontSize: 12, marginTop: 2 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  infoLabel: { fontSize: 13 },
  infoValue: { fontSize: 13, fontWeight: '600' },
  changePasswordButton: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },
  changePasswordText: { fontSize: 15, fontWeight: '700' },
  logoutButton: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  logoutText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  watchBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  scanButton: {
    marginTop: 12,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 11,
    alignItems: 'center',
  },
});
