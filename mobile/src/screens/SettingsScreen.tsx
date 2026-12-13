import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { MobileUser } from './LoginScreen';
import { ChangePasswordScreen } from './ChangePasswordScreen';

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
  const [showChangePassword, setShowChangePassword] = useState(false);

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
});
