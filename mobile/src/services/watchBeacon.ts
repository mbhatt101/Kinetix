import * as SecureStore from 'expo-secure-store';
import { PermissionsAndroid, Platform } from 'react-native';
import { BleManager, Device, ScanMode, State } from 'react-native-ble-plx';
import { mobileApi } from './api';

export type AttendanceMode = 'MANUAL' | 'AUTO_BEACON';

export interface WatchBeacon {
  id: string;
  userId: string;
  label: string;
  deviceName: string | null;
  macAddress: string | null;
  peripheralUuid: string | null;
  serviceUuid: string | null;
  manufacturerDataHex: string | null;
  rssiThreshold: number;
  isVerified: boolean;
  isShared?: boolean;
  officeId?: string | null;
  verifiedAt: string | null;
  lastSeenAt: string | null;
  isActive: boolean;
}

export interface DiscoveredWatch {
  id: string;
  name: string;
  macAddress?: string;
  peripheralUuid?: string;
  serviceUuid?: string;
  manufacturerDataHex?: string;
  rssi: number;
}

export interface WatchMonitorStatus {
  active: boolean;
  message: string;
  error: string;
  lastAction?: string;
  lastTimestamp?: string;
}

const MODE_KEY = 'kinetix_attendance_mode';
const PING_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes throttle to minimize phone battery & network wakeups

let bleManager: BleManager | null = null;
let monitorActive = false;
let lastPingAt = 0;
let lastPingDate = '';
let currentStatus: WatchMonitorStatus = {
  active: false,
  message: '',
  error: '',
};
const statusListeners = new Set<(status: WatchMonitorStatus) => void>();

function updateStatus(patch: Partial<WatchMonitorStatus>): void {
  currentStatus = { ...currentStatus, ...patch };
  statusListeners.forEach((cb) => cb(currentStatus));
}

export function getWatchMonitorStatus(): WatchMonitorStatus {
  return currentStatus;
}

export function subscribeWatchStatus(cb: (status: WatchMonitorStatus) => void): () => void {
  statusListeners.add(cb);
  cb(currentStatus);
  return () => {
    statusListeners.delete(cb);
  };
}

function getBleManager(): BleManager {
  if (Platform.OS === 'web') {
    throw new Error('Bluetooth Low Energy is not supported on web.');
  }
  if (!bleManager) {
    bleManager = new BleManager();
  }
  return bleManager;
}

function base64ToHex(b64?: string | null): string | undefined {
  if (!b64) return undefined;
  try {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let bin = '';
    const clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
    for (let i = 0; i < clean.length; i += 4) {
      const e1 = chars.indexOf(clean[i]);
      const e2 = chars.indexOf(clean[i + 1]);
      const e3 = chars.indexOf(clean[i + 2]);
      const e4 = chars.indexOf(clean[i + 3]);
      const n = (e1 << 18) | (e2 << 12) | ((e3 & 63) << 6) | (e4 & 63);
      bin += String.fromCharCode((n >> 16) & 255);
      if (clean[i + 2] !== '=') bin += String.fromCharCode((n >> 8) & 255);
      if (clean[i + 3] !== '=') bin += String.fromCharCode(n & 255);
    }
    return Array.from(bin, (c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
  } catch {
    return undefined;
  }
}

export async function getAttendanceMode(): Promise<AttendanceMode> {
  if (Platform.OS === 'web') {
    const val = typeof localStorage !== 'undefined' ? localStorage.getItem(MODE_KEY) : null;
    return val === 'AUTO_BEACON' ? 'AUTO_BEACON' : 'MANUAL';
  }
  const val = await SecureStore.getItemAsync(MODE_KEY);
  return val === 'AUTO_BEACON' ? 'AUTO_BEACON' : 'MANUAL';
}

export async function setAttendanceMode(mode: AttendanceMode): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MODE_KEY, mode);
    }
    return;
  }
  await SecureStore.setItemAsync(MODE_KEY, mode);
}

export async function requestBlePermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : 31;
    if (apiLevel >= 31) {
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);
      return (
        results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] === PermissionsAndroid.RESULTS.GRANTED &&
        results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] === PermissionsAndroid.RESULTS.GRANTED
      );
    }
    const fine = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    return fine === PermissionsAndroid.RESULTS.GRANTED;
  }
  return true;
}

function mapDeviceToWatch(device: Device): DiscoveredWatch {
  const name = device.name || device.localName || 'Unknown BLE Device';
  return {
    id: device.id,
    name,
    macAddress: Platform.OS === 'android' ? device.id.toUpperCase() : undefined,
    peripheralUuid: Platform.OS === 'ios' ? device.id.toLowerCase() : undefined,
    serviceUuid: device.serviceUUIDs?.[0]?.toLowerCase(),
    manufacturerDataHex: base64ToHex(device.manufacturerData),
    rssi: device.rssi ?? -100,
  };
}

export async function scanNearbyWatches(durationMs = 10000): Promise<DiscoveredWatch[]> {
  const granted = await requestBlePermissions();
  if (!granted) {
    throw new Error('Bluetooth and Location permissions are required to scan for your smartwatch.');
  }

  const manager = getBleManager();
  const bleState = await manager.state();
  if (bleState !== State.PoweredOn) {
    throw new Error(`Bluetooth is ${bleState}. Please turn on Bluetooth and try again.`);
  }

  const seen = new Map<string, DiscoveredWatch>();

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      manager.stopDeviceScan();
      const sorted = Array.from(seen.values()).sort((a, b) => {
        const aIsNoise = /noise|colorfit/i.test(a.name) ? 1 : 0;
        const bIsNoise = /noise|colorfit/i.test(b.name) ? 1 : 0;
        if (aIsNoise !== bIsNoise) return bIsNoise - aIsNoise;
        return b.rssi - a.rssi;
      });
      resolve(sorted);
    };

    const timer = setTimeout(finish, durationMs);

    manager.startDeviceScan(
      null,
      { scanMode: ScanMode.Balanced, allowDuplicates: false },
      (error, device) => {
        if (error) {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            manager.stopDeviceScan();
            reject(new Error(error.message || 'BLE scan failed'));
          }
          return;
        }
        if (device && (device.name || device.localName)) {
          seen.set(device.id, mapDeviceToWatch(device));
        }
      }
    );
  });
}

export async function fetchMyWatchBeacons(): Promise<WatchBeacon[]> {
  const res = await mobileApi<{ watchBeacons: WatchBeacon[] }>('/api/beacons/me');
  return res.watchBeacons;
}

export async function verifyAndSaveWatch(
  watch: DiscoveredWatch,
  options?: { isShared?: boolean }
): Promise<WatchBeacon> {
  const res = await mobileApi<{ watchBeacon: WatchBeacon }>('/api/beacons/verify', {
    method: 'POST',
    body: JSON.stringify({
      label: watch.name,
      deviceName: watch.name,
      macAddress: watch.macAddress,
      peripheralUuid: watch.peripheralUuid,
      serviceUuid: watch.serviceUuid,
      manufacturerDataHex: watch.manufacturerDataHex,
      rssi: watch.rssi,
      isShared: options?.isShared ?? false,
    }),
  });
  return res.watchBeacon;
}

export async function removeWatchBeacon(id: string): Promise<void> {
  await mobileApi(`/api/beacons/${id}`, { method: 'DELETE' });
}

export async function startWatchMonitor(
  onRegistered?: (result: { action: string; timestamp: string }) => void,
  onError?: (message: string) => void
): Promise<void> {
  if (monitorActive || Platform.OS === 'web') return;

  const mode = await getAttendanceMode();
  if (mode !== 'AUTO_BEACON') {
    updateStatus({ active: false, message: '', error: '' });
    return;
  }

  let watches: WatchBeacon[] = [];
  try {
    watches = await fetchMyWatchBeacons();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to load registered watch beacons';
    updateStatus({ active: false, error: msg });
    onError?.(msg);
    return;
  }

  const activeWatches = watches.filter((w) => w.isVerified && w.isActive);
  if (activeWatches.length === 0) {
    const msg = 'No verified watch beacon found. Ask an Admin to scan & verify the watch.';
    updateStatus({ active: false, error: msg });
    onError?.(msg);
    return;
  }

  const granted = await requestBlePermissions();
  if (!granted) {
    const msg = 'Bluetooth permission required for Auto Watch Beacon.';
    updateStatus({ active: false, error: msg });
    onError?.(msg);
    return;
  }

  const manager = getBleManager();
  const bleState = await manager.state();
  if (bleState !== State.PoweredOn) {
    const msg = `Bluetooth is ${bleState}. Turn on Bluetooth for Auto Watch Beacon.`;
    updateStatus({ active: false, error: msg });
    onError?.(msg);
    return;
  }

  monitorActive = true;
  updateStatus({
    active: true,
    error: '',
    message: `Listening for ${activeWatches.map((w) => w.label).join(', ')}...`,
  });

  let inFlight = false;

  // Pass null for serviceUUIDs so advertisements that omit 128-bit service UUIDs are still received.
  manager.startDeviceScan(
    null,
    { scanMode: ScanMode.LowPower, allowDuplicates: true },
    async (error, device) => {
      if (error) {
        updateStatus({ error: error.message || 'BLE monitor error' });
        onError?.(error.message || 'BLE monitor error');
        return;
      }
      if (!device || !monitorActive || inFlight) return;

      const matchedWatch = activeWatches.find((w) => {
        const matchesMac =
          Boolean(w.macAddress) && device.id.toUpperCase() === w.macAddress!.toUpperCase();
        const matchesUuid =
          Boolean(w.peripheralUuid) && device.id.toLowerCase() === w.peripheralUuid!.toLowerCase();
        return matchesMac || matchesUuid;
      });

      if (!matchedWatch) return;

      const rssi = device.rssi ?? -70;
      if (rssi < matchedWatch.rssiThreshold) {
        updateStatus({
          message: `${matchedWatch.label} seen (${rssi} dBm), waiting for ≥${matchedWatch.rssiThreshold} dBm`,
        });
        return;
      }

      const nowMs = Date.now();
      const today = new Date().toISOString().slice(0, 10);
      const isNewDay = lastPingDate !== today;
      if (!isNewDay && nowMs - lastPingAt < PING_COOLDOWN_MS) {
        return;
      }

      inFlight = true;
      try {
        const res = await mobileApi<{
          action: string;
          record: { clockInAt: string; clockOutAt: string | null };
        }>('/api/attendance/beacon-register', {
          method: 'POST',
          body: JSON.stringify({
            watchBeaconId: matchedWatch.id,
            macAddress: Platform.OS === 'android' ? device.id.toUpperCase() : undefined,
            peripheralUuid: Platform.OS === 'ios' ? device.id.toLowerCase() : undefined,
            rssi,
          }),
        });
        lastPingAt = nowMs;
        lastPingDate = today;
        const ts = res.record.clockOutAt ?? res.record.clockInAt;
        const timeStr = new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        updateStatus({
          error: '',
          lastAction: res.action,
          lastTimestamp: ts,
          message: `${matchedWatch.label} (${rssi} dBm) · ${
            res.action === 'CLOCK_IN' ? 'Clocked in' : 'Clock-out updated'
          } at ${timeStr}`,
        });
        onRegistered?.({ action: res.action, timestamp: ts });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Beacon registration failed';
        updateStatus({ error: msg });
        onError?.(msg);
      } finally {
        inFlight = false;
      }
    }
  );
}

export function stopWatchMonitor(): void {
  monitorActive = false;
  if (bleManager && Platform.OS !== 'web') {
    bleManager.stopDeviceScan();
  }
  updateStatus({ active: false, message: '' });
}
