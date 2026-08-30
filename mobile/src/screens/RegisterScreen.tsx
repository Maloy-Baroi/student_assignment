import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Alert, Button, Field, styles } from '../components/ui';
import { colors, spacing } from '../theme';

export function RegisterScreen({ navigation }: { navigation: { navigate: (screen: string) => void } }) {
  const { register } = useAuth();
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone_number: '',
    password: '',
    password_confirm: '',
  });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function submit() {
    setBusy(true);
    setErrors({});
    setMessage('');
    try {
      await register({ ...form, email: form.email.trim() });
    } catch (caught) {
      const apiError = caught as ApiError;
      setErrors(apiError.errors);
      setMessage(apiError.message);
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: spacing.xl }]}>
        <Text style={styles.h1}>Create an account</Text>
        <Text style={[styles.muted, { marginTop: 6, marginBottom: spacing.lg }]}>
          You will pick a plan after signing up.
        </Text>

        {message ? <Alert>{message}</Alert> : null}

        <Field
          label="Full name"
          value={form.full_name}
          onChangeText={set('full_name')}
          error={errors.full_name?.[0]}
          placeholder="Your name"
        />
        <Field
          label="Email"
          value={form.email}
          onChangeText={set('email')}
          autoCapitalize="none"
          keyboardType="email-address"
          error={errors.email?.[0]}
          placeholder="you@university.edu"
        />
        <Field
          label="Phone number"
          value={form.phone_number}
          onChangeText={set('phone_number')}
          keyboardType="phone-pad"
          error={errors.phone_number?.[0]}
          placeholder="Optional"
        />
        <Field
          label="Password"
          value={form.password}
          onChangeText={set('password')}
          secureTextEntry
          error={errors.password?.[0]}
          hint="At least 8 characters, not entirely numeric."
        />
        <Field
          label="Confirm password"
          value={form.password_confirm}
          onChangeText={set('password_confirm')}
          secureTextEntry
          error={errors.password_confirm?.[0]}
        />

        <Button label="Create account" onPress={submit} loading={busy} />

        <View style={{ marginTop: spacing.lg, alignItems: 'center' }}>
          <Pressable onPress={() => navigation.navigate('Login')}>
            <Text style={{ color: colors.accent, fontSize: 14 }}>Already registered? Sign in</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
