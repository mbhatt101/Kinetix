import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { mobileApi, setStoredToken } from '../services/api';
import { useTheme } from '../context/ThemeContext';

export interface MobileUser {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  department: string;
  roleName: string;
  permissions: string[];
  mustChangePassword: boolean;
}

type LoginMode = 'password' | 'otp' | 'forgot';

export function LoginScreen({ onSuccess }: { onSuccess: (user: MobileUser) => void }) {
  const { colors } = useTheme();
  const [mode, setMode] = useState<LoginMode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cooldown, setCooldown] = useState(0);

  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const switchMode = (nextMode: LoginMode) => {
    setMode(nextMode);
    setOtpSent(false);
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setInfo('');
  };

  const handleLogin = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await mobileApi<{ token: string; user: MobileUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      await setStoredToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const purpose = mode === 'forgot' ? 'RESET_PASSWORD' : 'LOGIN';
      const res = await mobileApi<{ message: string }>('/api/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ email, purpose }),
      });
      setOtpSent(true);
      setCooldown(60);
      setInfo(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await mobileApi<{ token: string; user: MobileUser }>('/api/auth/otp/login', {
        method: 'POST',
        body: JSON.stringify({ email, otp: otp.trim() }),
      });
      await setStoredToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setError('');
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const res = await mobileApi<{ message: string }>('/api/auth/password/reset', {
        method: 'POST',
        body: JSON.stringify({ email, otp: otp.trim(), newPassword }),
      });
      setMode('password');
      setOtpSent(false);
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
      setPassword('');
      setInfo(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.loginBg }]}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Kinetix Mobile</Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>
          Geolocation Attendance & Leave App
        </Text>

        {mode !== 'forgot' ? (
          <View style={[styles.modeRow, { backgroundColor: colors.pillBg }]}>
            <TouchableOpacity
              style={[
                styles.modeBtn,
                mode === 'password' && { backgroundColor: colors.card },
              ]}
              onPress={() => switchMode('password')}
            >
              <Text
                style={[
                  styles.modeText,
                  { color: mode === 'password' ? colors.text : colors.muted },
                ]}
              >
                Password
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'otp' && { backgroundColor: colors.card }]}
              onPress={() => switchMode('otp')}
            >
              <Text
                style={[
                  styles.modeText,
                  { color: mode === 'otp' ? colors.text : colors.muted },
                ]}
              >
                Email OTP
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.forgotHeader}>
            <TouchableOpacity onPress={() => switchMode('password')}>
              <Text style={[styles.linkText, { color: colors.accent }]}>← Back to Sign In</Text>
            </TouchableOpacity>
            <Text style={[styles.forgotTitle, { color: colors.text }]}>Reset Password</Text>
          </View>
        )}

        {error ? (
          <Text style={[styles.error, { backgroundColor: colors.errorBg, color: colors.errorText }]}>
            {error}
          </Text>
        ) : null}

        {info ? (
          <Text
            style={[
              styles.info,
              { backgroundColor: colors.pillBg, color: colors.textSecondary },
            ]}
          >
            {info}
          </Text>
        ) : null}

        {(!otpSent || mode === 'password') && (
          <>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Work Email</Text>
            <TextInput
              style={[
                styles.input,
                {
                  borderColor: colors.inputBorder,
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                },
              ]}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              placeholder="you@company.com"
              placeholderTextColor={colors.placeholder}
            />
          </>
        )}

        {mode === 'password' && (
          <>
            <View style={styles.labelRow}>
              <Text style={[styles.label, { color: colors.textSecondary, marginBottom: 0 }]}>
                Password
              </Text>
              <TouchableOpacity onPress={() => switchMode('forgot')}>
                <Text style={[styles.linkText, { color: colors.accent }]}>Forgot password?</Text>
              </TouchableOpacity>
            </View>
            <View
              style={[
                styles.passwordContainer,
                { borderColor: colors.inputBorder, backgroundColor: colors.inputBg },
              ]}
            >
              <TextInput
                style={[styles.passwordInput, { color: colors.text }]}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                style={styles.toggleButton}
                onPress={() => setShowPassword((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                <Text style={[styles.toggleText, { color: colors.accent }]}>
                  {showPassword ? 'Hide' : 'Show'}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.button,
                { backgroundColor: colors.accent },
                loading && styles.buttonDisabled,
              ]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Sign In</Text>
              )}
            </TouchableOpacity>
          </>
        )}

        {mode !== 'password' && !otpSent && (
          <TouchableOpacity
            style={[
              styles.button,
              { backgroundColor: colors.accent },
              loading && styles.buttonDisabled,
            ]}
            onPress={handleRequestOtp}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>
                {mode === 'forgot' ? 'Send Reset Code' : 'Send Sign-In Code'}
              </Text>
            )}
          </TouchableOpacity>
        )}

        {mode !== 'password' && otpSent && (
          <>
            <View style={styles.labelRow}>
              <Text style={[styles.label, { color: colors.textSecondary, marginBottom: 0 }]}>
                6-Digit OTP
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setOtpSent(false);
                  setOtp('');
                  setError('');
                  setInfo('');
                }}
              >
                <Text style={[styles.linkText, { color: colors.accent }]}>Change email</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={[
                styles.input,
                styles.otpInput,
                {
                  borderColor: colors.inputBorder,
                  backgroundColor: colors.inputBg,
                  color: colors.text,
                },
              ]}
              keyboardType="number-pad"
              maxLength={6}
              value={otp}
              onChangeText={(text) => setOtp(text.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              placeholderTextColor={colors.placeholder}
            />

            {mode === 'forgot' && (
              <>
                <Text style={[styles.label, { color: colors.textSecondary }]}>New Password</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      borderColor: colors.inputBorder,
                      backgroundColor: colors.inputBg,
                      color: colors.text,
                    },
                  ]}
                  secureTextEntry
                  autoCapitalize="none"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="At least 8 characters"
                  placeholderTextColor={colors.placeholder}
                />

                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Confirm New Password
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      borderColor: colors.inputBorder,
                      backgroundColor: colors.inputBg,
                      color: colors.text,
                    },
                  ]}
                  secureTextEntry
                  autoCapitalize="none"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />
              </>
            )}

            <TouchableOpacity
              style={[
                styles.button,
                { backgroundColor: colors.accent },
                (loading || otp.length !== 6) && styles.buttonDisabled,
              ]}
              onPress={mode === 'forgot' ? handleResetPassword : handleOtpLogin}
              disabled={loading || otp.length !== 6}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>
                  {mode === 'forgot' ? 'Reset Password' : 'Verify & Sign In'}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.resendButton, { borderColor: colors.border }]}
              onPress={handleRequestOtp}
              disabled={loading || cooldown > 0}
            >
              <Text style={[styles.resendText, { color: colors.textSecondary }]}>
                {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#f1f5f9' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#64748b', marginTop: 4, marginBottom: 16 },
  modeRow: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 4,
    marginBottom: 16,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  modeText: { fontSize: 13, fontWeight: '600' },
  forgotHeader: { marginBottom: 14, gap: 6 },
  forgotTitle: { fontSize: 17, fontWeight: '700' },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  linkText: { fontSize: 12, fontWeight: '600' },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0f172a',
    marginBottom: 14,
  },
  otpInput: {
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 6,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    marginBottom: 14,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0f172a',
  },
  toggleButton: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4f46e5',
  },
  button: {
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  resendButton: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  resendText: { fontSize: 13, fontWeight: '600' },
  error: {
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    fontSize: 13,
  },
  info: {
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    fontSize: 13,
  },
});
