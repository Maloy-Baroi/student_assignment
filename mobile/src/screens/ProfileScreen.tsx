import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { ApiError, api } from '../api/client';
import { formatDate } from '../api/format';
import { useAuth } from '../auth/AuthContext';
import { Alert, Button, Card, Field, SectionHeading, styles } from '../components/ui';
import { colors, spacing } from '../theme';

export function ProfileScreen() {
  const { user, signOut, refreshUser } = useAuth();

  const [details, setDetails] = useState({
    full_name: user?.full_name ?? '',
    phone_number: user?.phone_number ?? '',
  });
  const [passwords, setPasswords] = useState({
    current_password: '',
    new_password: '',
    new_password_confirm: '',
  });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [notice, setNotice] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState('');

  async function saveDetails() {
    setBusy('details');
    setErrors({});
    setProblem('');
    setNotice('');
    try {
      await api.patch('/profile/', details);
      await refreshUser();
      setNotice('Profile updated.');
    } catch (caught) {
      const apiError = caught as ApiError;
      setErrors(apiError.errors);
      setProblem(apiError.message);
    } finally {
      setBusy('');
    }
  }

  async function changePassword() {
    setBusy('password');
    setErrors({});
    setProblem('');
    setNotice('');
    try {
      await api.post('/auth/password/', passwords);
      setPasswords({ current_password: '', new_password: '', new_password_confirm: '' });
      setNotice('Password changed.');
    } catch (caught) {
      const apiError = caught as ApiError;
      setErrors(apiError.errors);
      setProblem(apiError.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {problem ? <Alert>{problem}</Alert> : null}
      {notice ? <Alert tone="warn">{notice}</Alert> : null}

      <Card style={{ marginBottom: spacing.lg }}>
        <Text style={{ fontSize: 16, fontWeight: '700' }}>{user?.email}</Text>
        <Text style={[styles.muted, { marginTop: 3 }]}>
          {user?.role === 'HELPER' ? 'Helper' : 'Student'} · joined{' '}
          {formatDate(user?.date_joined ?? null)}
        </Text>
      </Card>

      <SectionHeading>Your details</SectionHeading>
      <Field
        label="Full name"
        value={details.full_name}
        onChangeText={(value) => setDetails((c) => ({ ...c, full_name: value }))}
        error={errors.full_name?.[0]}
      />
      <Field
        label="Phone number"
        value={details.phone_number}
        onChangeText={(value) => setDetails((c) => ({ ...c, phone_number: value }))}
        keyboardType="phone-pad"
        error={errors.phone_number?.[0]}
      />
      <Button label="Save changes" onPress={saveDetails} loading={busy === 'details'} />

      <View style={{ marginTop: spacing.xl }}>
        <SectionHeading>Change password</SectionHeading>
        <Field
          label="Current password"
          value={passwords.current_password}
          onChangeText={(value) => setPasswords((c) => ({ ...c, current_password: value }))}
          secureTextEntry
          error={errors.current_password?.[0]}
        />
        <Field
          label="New password"
          value={passwords.new_password}
          onChangeText={(value) => setPasswords((c) => ({ ...c, new_password: value }))}
          secureTextEntry
          error={errors.new_password?.[0]}
        />
        <Field
          label="Confirm new password"
          value={passwords.new_password_confirm}
          onChangeText={(value) => setPasswords((c) => ({ ...c, new_password_confirm: value }))}
          secureTextEntry
          error={errors.new_password_confirm?.[0]}
        />
        <Button
          label="Change password"
          variant="secondary"
          onPress={changePassword}
          loading={busy === 'password'}
        />
      </View>

      <View style={{ marginTop: spacing.xl, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing.lg }}>
        <Button label="Sign out" variant="secondary" onPress={signOut} />
      </View>
    </ScrollView>
  );
}
