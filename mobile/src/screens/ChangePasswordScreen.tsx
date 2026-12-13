import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { mobileApi } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import type { MobileUser } from './LoginScreen';

interface ChangePasswordScreenProps {
  user: MobileUser;
  forced?: boolean;
  onSuccess: (updatedUser: MobileUser) => void;
  onCancel?: () => void;
  onLogout?: () => void;
}

export function ChangePasswordScreen({
  user,
  forced = false,
  onSuccess,
  onCancel,
  onLogout,
}: ChangePasswordScreenProps) {
  const { colors } = useTheme();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const res = await mobileApi<{ user: MobileUser }>('/api/auth/password/change', {
        method: 'POST',
        body: JSON.stringify({
          newPassword,
          ...(forced ? {} : { currentPassword }),
        }),
      });
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.loginBg }]}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>
          {forced ? 'Set Your Password' : 'Change Password'}
        </Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>
          {forced
            ? `Welcome, ${user.name}. Please set a new password before continuing.`
            : 'Update your account password.'}
        </Text>

        {error ? (
          <Text style={[styles.error, { backgroundColor: colors.errorBg, color: colors.errorText }]}>
            {error}
          </Text>
        ) : null}

        {!forced && (
          <>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Current Password</Text>
            <TextInput
              style={[
                styles.input,
                {
                  borderColor: colors.inputBorder,
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                },
              ]}
              secureTextEntry={!showPasswords}
              autoCapitalize="none"
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />
          </>
        )}

        <Text style={[styles.label, { color: colors.textSecondary }]}>New Password</Text>
        <View
          style={[
            styles.passwordContainer,
            { borderColor: colors.inputBorder, backgroundColor: colors.inputBg },
          ]}
        >
          <TextInput
            style={[styles.passwordInput, { color: colors.text }]}
            secureTextEntry={!showPasswords}
            autoCapitalize="none"
            placeholder="At least 8 characters"
            placeholderTextColor={colors.placeholder}
            value={newPassword}
            onChangeText={setNewPassword}
          />
          <TouchableOpacity
            style={styles.toggleButton}
            onPress={() => setShowPasswords((prev) => !prev)}
          >
            <Text style={[styles.toggleText, { color: colors.accent }]}>
              {showPasswords ? 'Hide' : 'Show'}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.label, { color: colors.textSecondary }]}>Confirm New Password</Text>
        <TextInput
          style={[
            styles.input,
            {
              borderColor: colors.inputBorder,
              backgroundColor: colors.inputBg,
              color: colors.text,
            },
          ]}
          secureTextEntry={!showPasswords}
          autoCapitalize="none"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
        />

        <TouchableOpacity
          style={[
            styles.button,
            { backgroundColor: colors.accent },
            loading && styles.buttonDisabled,
          ]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Update Password</Text>
          )}
        </TouchableOpacity>

        {forced && onLogout ? (
          <TouchableOpacity
            style={[styles.secondaryBtn, { borderColor: colors.border }]}
            onPress={onLogout}
          >
            <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}>Sign Out</Text>
          </TouchableOpacity>
        ) : onCancel ? (
          <TouchableOpacity
            style={[styles.secondaryBtn, { borderColor: colors.border }]}
            onPress={onCancel}
          >
            <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}>Cancel</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 20 },
  card: {
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
  },
  title: { fontSize: 20, fontWeight: '700' },
  subtitle: { fontSize: 13, marginTop: 4, marginBottom: 18 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    marginBottom: 14,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    marginBottom: 14,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  toggleButton: { paddingHorizontal: 12, paddingVertical: 10 },
  toggleText: { fontSize: 13, fontWeight: '600' },
  button: {
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  secondaryBtn: {
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '600' },
  error: {
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    fontSize: 13,
  },
});
