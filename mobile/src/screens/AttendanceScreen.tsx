import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  AppStateStatus,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { mobileApi } from '../services/api';
import {
  AttendanceMode,
  getAttendanceMode,
  getWatchMonitorStatus,
  subscribeWatchStatus,
  WatchMonitorStatus,
} from '../services/watchBeacon';
import { findNearestOffice, OfficeLocation } from '../utils/geofence';
import { useTheme } from '../context/ThemeContext';

interface AttendanceRecord {
  id: string;
  date: string;
  clockInAt: string;
  clockOutAt: string | null;
  status: string;
  totalMinutes: number | null;
  office?: { id: string; name: string };
}

export function AttendanceScreen() {
  const { colors } = useTheme();
  const [offices, setOffices] = useState<OfficeLocation[]>([]);
  const [activeShift, setActiveShift] = useState<AttendanceRecord | null>(null);
  const [coords, setCoords] = useState<{
    latitude: number;
    longitude: number;
    accuracy: number | null;
    mocked?: boolean;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [attendanceMode, setAttendanceMode] = useState<AttendanceMode>('MANUAL');
  const [watchStatus, setWatchStatus] = useState<WatchMonitorStatus>(getWatchMonitorStatus);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const loadingRef = useRef(false);

  const loadState = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setErrorMsg('');
    setLoading(true);
    try {
      const [officeRes, todayRes, mode] = await Promise.all([
        mobileApi<{ offices: OfficeLocation[] }>('/api/offices'),
        mobileApi<{ activeShift: AttendanceRecord | null }>('/api/attendance/today'),
        getAttendanceMode(),
      ]);
      setOffices(officeRes.offices);
      setActiveShift(todayRes.activeShift);
      setAttendanceMode(mode);

      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setErrorMsg('Location permission is required to register attendance.');
        return;
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
      });
      setCoords({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        accuracy: loc.coords.accuracy ?? null,
        mocked: loc.mocked,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load location');
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  useEffect(() => {
    return subscribeWatchStatus((status) => {
      setWatchStatus(status);
      if (status.lastAction) {
        loadState();
      }
    });
  }, [loadState]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (appStateRef.current !== 'active' && nextAppState === 'active') {
        loadState();
      }
      appStateRef.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, [loadState]);

  const geo = coords
    ? findNearestOffice(coords.latitude, coords.longitude, offices)
    : { nearest: null, distanceMeters: null, isInside: false };
  const clockInDisabled = submitting || !geo.isInside;

  const handleClock = async (type: 'in' | 'out') => {
    setErrorMsg('');
    setStatusMsg('');
    setSubmitting(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setErrorMsg('Location permission is required to register attendance.');
        return;
      }

      const freshLoc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
      });
      const freshCoords = {
        latitude: freshLoc.coords.latitude,
        longitude: freshLoc.coords.longitude,
        accuracy: freshLoc.coords.accuracy ?? null,
        mocked: freshLoc.mocked,
      };
      setCoords(freshCoords);

      if (freshCoords.mocked) {
        setErrorMsg('Mocked or spoofed GPS location detected. Disable mock locations to continue.');
        return;
      }
      if (freshCoords.accuracy !== null && freshCoords.accuracy > 50) {
        setErrorMsg(
          `GPS accuracy is too low (±${Math.round(freshCoords.accuracy)}m). Please wait for a clearer GPS signal (≤50m).`
        );
        return;
      }

      const endpoint = type === 'in' ? '/api/attendance/clock-in' : '/api/attendance/clock-out';
      await mobileApi(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          latitude: freshCoords.latitude,
          longitude: freshCoords.longitude,
          accuracyMeters: freshCoords.accuracy ?? undefined,
          isMocked: Boolean(freshCoords.mocked),
        }),
      });
      setStatusMsg(
        type === 'in' ? 'Clock-In registered inside office geofence.' : 'Clock-Out registered.'
      );
      await loadState();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Attendance registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadState} />}
    >
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>
          Attendance Mode: {attendanceMode === 'AUTO_BEACON' ? 'Auto (Smartwatch Beacon)' : 'Manual (Geofence)'}
        </Text>
        <Text style={[styles.muted, { color: colors.muted }]}>
          {attendanceMode === 'AUTO_BEACON'
            ? watchStatus.message ||
              'Your phone listens for the verified Noise ColorFit Pro 2 in low-power mode. Change this anytime in Settings.'
            : 'Use Clock In / Clock Out below inside office geofence, or enable Auto Smartwatch Beacon in Settings.'}
        </Text>
        {attendanceMode === 'AUTO_BEACON' && watchStatus.error ? (
          <Text style={{ color: colors.errorText, fontSize: 12, marginTop: 6 }}>
            {watchStatus.error}
          </Text>
        ) : null}
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Geofence Status</Text>
        {coords ? (
          <>
            <Text style={[styles.coordText, { color: colors.muted }]}>
              GPS: {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}
              {coords.accuracy ? ` (±${Math.round(coords.accuracy)}m)` : ''}
            </Text>
            {geo.nearest ? (
              <View style={styles.geoBox}>
                <Text style={[styles.officeName, { color: colors.text }]}>{geo.nearest.name}</Text>
                <Text style={[styles.distanceText, { color: colors.muted }]}>
                  Distance: {geo.distanceMeters} m (Allowed: {geo.nearest.radiusMeters} m)
                </Text>
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: geo.isInside ? colors.badgeInBg : colors.badgeOutBg },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: geo.isInside ? colors.badgeInText : colors.badgeOutText,
                    }}
                  >
                    {geo.isInside ? 'INSIDE OFFICE PREMISES' : 'OUTSIDE OFFICE GEOFENCE'}
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={[styles.muted, { color: colors.muted }]}>
                No active office geofences configured.
              </Text>
            )}
          </>
        ) : (
          <Text style={[styles.muted, { color: colors.muted }]}>Fetching GPS coordinates...</Text>
        )}
      </View>

      {errorMsg ? (
        <Text style={[styles.errorBox, { backgroundColor: colors.errorBg, color: colors.errorText }]}>
          {errorMsg}
        </Text>
      ) : null}
      {statusMsg ? (
        <Text
          style={[styles.successBox, { backgroundColor: colors.successBg, color: colors.successText }]}
        >
          {statusMsg}
        </Text>
      ) : null}

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Today&apos;s Shift</Text>
        {activeShift ? (
          <>
            <Text style={[styles.shiftText, { color: colors.textSecondary }]}>
              Clocked in at{' '}
              {new Date(activeShift.clockInAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}{' '}
              ({activeShift.office?.name ?? 'Office'})
            </Text>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                { backgroundColor: colors.danger },
                submitting && styles.disabled,
              ]}
              onPress={() => handleClock('out')}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.actionBtnText}>Clock Out</Text>
              )}
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={[styles.shiftText, { color: colors.textSecondary }]}>
              You are currently not clocked in.
            </Text>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                { backgroundColor: colors.accent },
                clockInDisabled && styles.disabled,
              ]}
              onPress={() => handleClock('in')}
              disabled={clockInDisabled}
              accessibilityState={{ disabled: clockInDisabled }}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.actionBtnText}>Clock In</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, gap: 16 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 10 },
  coordText: { fontSize: 12, color: '#475569', fontFamily: 'monospace' },
  geoBox: { marginTop: 12, gap: 6 },
  officeName: { fontSize: 15, fontWeight: '600', color: '#1e293b' },
  distanceText: { fontSize: 13, color: '#475569' },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, marginTop: 4 },
  badgeInside: { backgroundColor: '#dcfce7' },
  badgeOutside: { backgroundColor: '#fee2e2' },
  badgeTextIn: { fontSize: 11, fontWeight: '700', color: '#166534' },
  badgeTextOut: { fontSize: 11, fontWeight: '700', color: '#991b1b' },
  muted: { fontSize: 13, color: '#64748b' },
  shiftText: { fontSize: 14, color: '#334155', marginBottom: 14 },
  actionBtn: { borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  clockInBtn: { backgroundColor: '#4f46e5' },
  clockOutBtn: { backgroundColor: '#dc2626' },
  disabled: { opacity: 0.6 },
  actionBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  errorBox: {
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    padding: 12,
    borderRadius: 10,
    fontSize: 13,
  },
  successBox: {
    backgroundColor: '#ecfdf5',
    color: '#047857',
    padding: 12,
    borderRadius: 10,
    fontSize: 13,
  },
});
