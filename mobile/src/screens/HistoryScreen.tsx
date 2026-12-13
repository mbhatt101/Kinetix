import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { mobileApi } from '../services/api';
import { useTheme } from '../context/ThemeContext';

interface AttendanceRecord {
  id: string;
  date: string;
  clockInAt: string;
  clockOutAt: string | null;
  clockInDistanceMeters: number;
  status: string;
  totalMinutes: number | null;
  office?: { name: string };
}

export function HistoryScreen() {
  const { colors } = useTheme();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await mobileApi<{ records: AttendanceRecord[] }>('/api/attendance/me');
      setRecords(res.records);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
    >
      {records.map((r) => (
        <View
          key={r.id}
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={styles.row}>
            <Text style={[styles.date, { color: colors.text }]}>{r.date}</Text>
            <Text style={[styles.status, { color: colors.accent }]}>{r.status}</Text>
          </View>
          <Text style={[styles.office, { color: colors.textSecondary }]}>
            {r.office?.name ?? 'Office'}
          </Text>
          <Text style={[styles.meta, { color: colors.muted }]}>
            In: {new Date(r.clockInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            {' · '}
            Out:{' '}
            {r.clockOutAt
              ? new Date(r.clockOutAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : 'Active'}
            {r.totalMinutes ? ` · ${(r.totalMinutes / 60).toFixed(1)}h` : ''}
          </Text>
        </View>
      ))}
      {!loading && records.length === 0 ? (
        <Text style={[styles.empty, { color: colors.muted }]}>No attendance records yet.</Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, gap: 12 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  date: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  status: { fontSize: 12, fontWeight: '700', color: '#4f46e5' },
  office: { fontSize: 13, color: '#334155', marginBottom: 4 },
  meta: { fontSize: 12, color: '#64748b' },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 40 },
});
