import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Alert, Button, Field, styles } from '../components/ui';
import { colors, spacing } from '../theme';

export function LoginScreen({ navigation }: { navigation: { navigate: (screen: string) => void } }) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError('');
    try {
      await signIn(email.trim(), password);
    } catch (caught) {
      const apiError = caught as ApiError;
      setError(apiError.errors.detail?.[0] ?? apiError.message);
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: spacing.xl }]}>
        <Text style={styles.h1}>Sign in</Text>
        <Text style={[styles.muted, { marginTop: 6, marginBottom: spacing.lg }]}>
          Academic support for your coursework.
        </Text>

        {error ? <Alert>{error}</Alert> : null}

        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          placeholder="you@university.edu"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="password"
          textContentType="password"
          placeholder="••••••••"
        />

        <Button label="Sign in" onPress={submit} loading={busy} />

        <View style={{ marginTop: spacing.lg, alignItems: 'center' }}>
          <Pressable onPress={() => navigation.navigate('Register')}>
            <Text style={{ color: colors.accent, fontSize: 14 }}>
              No account yet? Create one
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
