import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';

import { ApiError, api } from '../api/client';
import { formatDate } from '../api/format';
import type { RequestDetail, RequestType, StudentDashboard } from '../api/types';
import { Alert, Button, Card, Field, SectionHeading, styles } from '../components/ui';
import { colors, spacing } from '../theme';

const TYPES: { value: RequestType; label: string }[] = [
  { value: 'ASSIGNMENT', label: 'Assignment' },
  { value: 'PROJECT', label: 'Project' },
];

/** Mirrors the server default so the field is pre-filled with a date the API will accept. */
function defaultDeadline(): string {
  const date = new Date(Date.now() + 6 * 86_400_000);
  return date.toISOString().slice(0, 10);
}

export function CreateRequestScreen({ navigation }: { navigation: any }) {
  const [form, setForm] = useState({
    request_type: 'ASSIGNMENT' as RequestType,
    title: '',
    description: '',
    requirements: '',
    deadline: defaultDeadline(),
  });
  const [acknowledged, setAcknowledged] = useState(false);
  const [notice, setNotice] = useState('');
  const [earliest, setEarliest] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get<StudentDashboard>('/dashboard/student/')
      .then((data) => {
        setNotice(data.integrity_notice);
        setEarliest(data.earliest_deadline);
      })
      .catch(() => undefined);
  }, []);

  const set = (key: keyof typeof form) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function submit() {
    setBusy(true);
    setErrors({});
    setMessage('');
    try {
      // Send midday local time so the date the student picked survives timezone conversion.
      const created = await api.post<{ request: RequestDetail }>('/requests/', {
        ...form,
        deadline: new Date(`${form.deadline}T12:00:00`).toISOString(),
        integrity_acknowledged: acknowledged,
      });
      navigation.replace('RequestDetails', { id: created.request.id });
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
      <ScrollView contentContainerStyle={styles.content}>
        {message ? <Alert>{message}</Alert> : null}

        <SectionHeading>Type</SectionHeading>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
          {TYPES.map((option) => {
            const active = form.request_type === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => setForm((c) => ({ ...c, request_type: option.value }))}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 4,
                  alignItems: 'center',
                  backgroundColor: active ? colors.accentSoft : colors.white,
                  borderWidth: 1,
                  borderColor: active ? colors.accent : colors.line,
                }}
              >
                <Text style={{ fontWeight: '600', color: active ? colors.accent : colors.muted }}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {errors.request_type ? <Text style={{ color: colors.danger, fontSize: 12, marginBottom: spacing.sm }}>{errors.request_type[0]}</Text> : null}

        <Field
          label="Title"
          value={form.title}
          onChangeText={set('title')}
          error={errors.title?.[0]}
          placeholder="Week 6 statistics coursework"
        />
        <Field
          label="What is the work?"
          value={form.description}
          onChangeText={set('description')}
          multiline
          error={errors.description?.[0]}
          placeholder="Describe the task as your tutor set it."
        />
        <Field
          label="Where are you stuck?"
          value={form.requirements}
          onChangeText={set('requirements')}
          multiline
          error={errors.requirements?.[0]}
          hint="Tell us what you have tried and what you want explained."
        />
        <Field
          label="Deadline"
          value={form.deadline}
          onChangeText={set('deadline')}
          placeholder="YYYY-MM-DD"
          error={errors.deadline?.[0]}
          hint={
            earliest
              ? `Must be ${formatDate(earliest)} or later — we need at least five days.`
              : 'At least five days from today.'
          }
        />

        <Card style={{ backgroundColor: colors.neutralSoft, marginBottom: spacing.md }}>
          <Text style={[styles.muted, { marginBottom: spacing.sm }]}>{notice}</Text>
          <Pressable
            onPress={() => setAcknowledged((value) => !value)}
            style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}
          >
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: 3,
                borderWidth: 1,
                borderColor: acknowledged ? colors.accent : colors.muted,
                backgroundColor: acknowledged ? colors.accent : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 1,
              }}
            >
              {acknowledged ? <Text style={{ color: colors.white, fontSize: 13 }}>✓</Text> : null}
            </View>
            <Text style={{ flex: 1, fontSize: 13, lineHeight: 19, color: colors.ink }}>
              I confirm this is my own work to submit, and I am asking for help understanding it —
              not for someone to complete it for me.
            </Text>
          </Pressable>
          {errors.integrity_acknowledged ? (
            <Text style={{ color: colors.danger, fontSize: 12, marginTop: 8 }}>
              {errors.integrity_acknowledged[0]}
            </Text>
          ) : null}
        </Card>

        <Button label="Submit request" onPress={submit} loading={busy} disabled={!acknowledged} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
