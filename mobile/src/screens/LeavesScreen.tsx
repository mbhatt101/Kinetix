import React, { useEffect, useState } from 'react';
import {
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { mobileApi } from '../services/api';
import { useTheme } from '../context/ThemeContext';

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  if (y && m && d) {
    return new Date(y, m - 1, d);
  }
  return new Date();
}

interface LeaveType {
  id: string;
  code: string;
  name: string;
}

interface LeaveBalance {
  leaveTypeId: string;
  code: string;
  name: string;
  remainingDays: number;
  allocatedDays: number;
}

interface LeaveRequest {
  id: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  status: string;
  leaveType: LeaveType;
}

export function LeavesScreen() {
  const { colors } = useTheme();
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [selectedTypeId, setSelectedTypeId] = useState('');
  const [startDate, setStartDate] = useState(formatDate(new Date()));
  const [endDate, setEndDate] = useState(formatDate(new Date()));
  const [activePicker, setActivePicker] = useState<'start' | 'end' | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [ltRes, balRes, reqRes] = await Promise.all([
        mobileApi<{ leaveTypes: LeaveType[] }>('/api/leave-types'),
        mobileApi<{ balances: LeaveBalance[] }>('/api/leaves/balances/me'),
        mobileApi<{ requests: LeaveRequest[] }>('/api/leaves/me'),
      ]);
      setLeaveTypes(ltRes.leaveTypes);
      if (!selectedTypeId && ltRes.leaveTypes.length > 0) {
        setSelectedTypeId(ltRes.leaveTypes[0].id);
      }
      setBalances(balRes.balances);
      setRequests(reqRes.requests);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submitLeave = async () => {
    setError('');
    setMessage('');
    try {
      await mobileApi('/api/leaves', {
        method: 'POST',
        body: JSON.stringify({ leaveTypeId: selectedTypeId, startDate, endDate, reason }),
      });
      setReason('');
      setMessage('Leave request submitted.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply for leave');
    }
  };

  const handleDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setActivePicker(null);
    }
    if (event.type !== 'set' || !selectedDate || !activePicker) {
      return;
    }
    const formatted = formatDate(selectedDate);
    if (activePicker === 'start') {
      setStartDate(formatted);
      if (formatted > endDate) {
        setEndDate(formatted);
      }
    } else {
      setEndDate(formatted);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
    >
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Leave Balances</Text>
        <View style={styles.balanceGrid}>
          {balances.map((b) => (
            <View
              key={b.leaveTypeId}
              style={[styles.balancePill, { backgroundColor: colors.pillBg }]}
            >
              <Text style={[styles.balanceCode, { color: colors.muted }]}>{b.name}</Text>
              <Text style={[styles.balanceVal, { color: colors.accent }]}>
                {b.remainingDays} / {b.allocatedDays}d
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Apply for Leave</Text>
        {error ? <Text style={[styles.error, { color: colors.errorText }]}>{error}</Text> : null}
        {message ? (
          <Text style={[styles.success, { color: colors.successText }]}>{message}</Text>
        ) : null}

        <View style={styles.typeRow}>
          {leaveTypes.map((lt) => (
            <TouchableOpacity
              key={lt.id}
              onPress={() => setSelectedTypeId(lt.id)}
              style={[
                styles.typeChip,
                { borderColor: colors.inputBorder },
                selectedTypeId === lt.id && {
                  backgroundColor: colors.accent,
                  borderColor: colors.accent,
                },
              ]}
            >
              <Text
                style={[
                  styles.typeChipText,
                  { color: colors.textSecondary },
                  selectedTypeId === lt.id && styles.typeChipTextActive,
                ]}
              >
                {lt.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Start Date</Text>
        <TouchableOpacity
          style={[
            styles.input,
            styles.dateField,
            {
              borderColor: colors.inputBorder,
              backgroundColor: colors.inputBg,
            },
          ]}
          onPress={() => setActivePicker('start')}
          accessibilityRole="button"
          accessibilityLabel="Select start date"
        >
          <Text style={{ fontSize: 14, color: colors.text }}>{startDate}</Text>
          <Text style={{ fontSize: 12, color: colors.accent, fontWeight: '600' }}>Select</Text>
        </TouchableOpacity>

        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>End Date</Text>
        <TouchableOpacity
          style={[
            styles.input,
            styles.dateField,
            {
              borderColor: colors.inputBorder,
              backgroundColor: colors.inputBg,
            },
          ]}
          onPress={() => setActivePicker('end')}
          accessibilityRole="button"
          accessibilityLabel="Select end date"
        >
          <Text style={{ fontSize: 14, color: colors.text }}>{endDate}</Text>
          <Text style={{ fontSize: 12, color: colors.accent, fontWeight: '600' }}>Select</Text>
        </TouchableOpacity>

        {activePicker ? (
          <View style={styles.pickerWrap}>
            <DateTimePicker
              value={parseDate(activePicker === 'start' ? startDate : endDate)}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              minimumDate={activePicker === 'end' ? parseDate(startDate) : undefined}
              themeVariant={colors.bg === '#0f172a' ? 'dark' : 'light'}
              onChange={handleDateChange}
            />
            {Platform.OS === 'ios' ? (
              <TouchableOpacity
                style={[styles.pickerDoneBtn, { backgroundColor: colors.pillBg }]}
                onPress={() => setActivePicker(null)}
              >
                <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 13 }}>Done</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Reason</Text>
        <TextInput
          style={[
            styles.input,
            styles.textArea,
            {
              borderColor: colors.inputBorder,
              backgroundColor: colors.inputBg,
              color: colors.text,
            },
          ]}
          value={reason}
          onChangeText={setReason}
          placeholder="Reason for leave"
          placeholderTextColor={colors.placeholder}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.accent }]}
          onPress={submitLeave}
        >
          <Text style={styles.btnText}>Submit Request</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Recent Requests</Text>
        {requests.map((r) => (
          <View key={r.id} style={[styles.reqRow, { borderTopColor: colors.border }]}>
            <View>
              <Text style={[styles.reqType, { color: colors.text }]}>{r.leaveType.name}</Text>
              <Text style={[styles.reqDates, { color: colors.muted }]}>
                {r.startDate} → {r.endDate} ({r.daysCount}d)
              </Text>
            </View>
            <Text style={[styles.reqStatus, { color: colors.accent }]}>{r.status}</Text>
          </View>
        ))}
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
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  title: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 10 },
  balanceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  balancePill: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  balanceCode: { fontSize: 12, color: '#475569' },
  balanceVal: { fontSize: 15, fontWeight: '700', color: '#4f46e5' },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  typeChipActive: { backgroundColor: '#4f46e5', borderColor: '#4f46e5' },
  typeChipText: { fontSize: 12, color: '#334155', fontWeight: '600' },
  typeChipTextActive: { color: '#fff' },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    marginBottom: 10,
  },
  dateField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerWrap: {
    marginBottom: 12,
  },
  pickerDoneBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 4,
  },
  textArea: {
    minHeight: 92,
    paddingTop: 10,
  },
  btn: { backgroundColor: '#4f46e5', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  error: { color: '#b91c1c', marginBottom: 8, fontSize: 13 },
  success: { color: '#047857', marginBottom: 8, fontSize: 13 },
  reqRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  reqType: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  reqDates: { fontSize: 12, color: '#64748b' },
  reqStatus: { fontSize: 12, fontWeight: '700', color: '#4f46e5' },
});
