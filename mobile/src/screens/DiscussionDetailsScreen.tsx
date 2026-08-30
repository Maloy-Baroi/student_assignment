import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';

import { ApiError, api } from '../api/client';
import { formatDateTime } from '../api/format';
import type { Discussion } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert, Button, Card, Field, Loading, SectionHeading, styles } from '../components/ui';
import { colors, spacing } from '../theme';

export function DiscussionDetailsScreen({ route }: { route: any }) {
  const { id } = route.params as { id: string };
  const { user } = useAuth();
  const isHelper = user?.role === 'HELPER';

  const [discussion, setDiscussion] = useState<Discussion | null>(null);
  const [when, setWhen] = useState('');
  const [duration, setDuration] = useState('30');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setDiscussion(await api.get<Discussion>(`/discussions/${id}/`));
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function act(key: string, work: () => Promise<unknown>) {
    setBusy(key);
    setError('');
    try {
      await work();
      await load();
    } catch (caught) {
      const apiError = caught as ApiError;
      setError(apiError.errors.detail?.[0] ?? apiError.message);
    } finally {
      setBusy('');
    }
  }

  if (loading) return <Loading />;
  if (!discussion) return <View style={styles.screen}><Alert>{error || 'Not found.'}</Alert></View>;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {error ? <Alert>{error}</Alert> : null}

      <Text style={{ fontVariant: ['tabular-nums'], fontSize: 13, color: colors.muted }}>
        {discussion.reference_number}
      </Text>
      <Text style={[styles.h1, { marginTop: 4 }]}>{discussion.request_title}</Text>
      <Text style={[styles.muted, { marginTop: 6, marginBottom: spacing.lg }]}>
        {discussion.status_display}
      </Text>

      <SectionHeading>Reason given</SectionHeading>
      <Text style={{ fontSize: 14, lineHeight: 21, marginBottom: spacing.lg }}>
        {discussion.reason}
      </Text>

      {discussion.zoom_join_url ? (
        <Card>
          <SectionHeading>Zoom meeting</SectionHeading>
          <Text style={{ fontSize: 14, fontWeight: '500' }}>
            {formatDateTime(discussion.scheduled_at)}
          </Text>
          <Text style={[styles.muted, { marginTop: 2 }]}>
            {discussion.duration_minutes} minutes
          </Text>
          <View style={{ marginTop: spacing.sm, marginBottom: spacing.sm }}>
            <Text style={styles.muted}>Passcode</Text>
            <Text style={{ fontVariant: ['tabular-nums'], fontSize: 14, marginTop: 2 }}>
              {discussion.zoom_password}
            </Text>
          </View>
          <Button label="Join meeting" onPress={() => Linking.openURL(discussion.zoom_join_url)} />
        </Card>
      ) : (
        <Card style={{ backgroundColor: colors.neutralSoft }}>
          <Text style={styles.muted}>
            {isHelper
              ? 'Pick a time below and a Zoom meeting will be created.'
              : 'Your helper will schedule a time shortly. You will be emailed the link.'}
          </Text>
        </Card>
      )}

      {isHelper && discussion.status === 'REQUESTED' ? (
        <Card style={{ marginTop: spacing.md }}>
          <SectionHeading>Schedule it</SectionHeading>
          <Field
            label="Date and time"
            value={when}
            onChangeText={setWhen}
            placeholder="YYYY-MM-DD HH:MM"
            hint="24-hour local time, e.g. 2026-09-04 15:30"
          />
          <Field
            label="Duration (minutes)"
            value={duration}
            onChangeText={setDuration}
            keyboardType="number-pad"
          />
          <Button
            label="Create Zoom meeting"
            loading={busy === 'schedule'}
            onPress={() =>
              act('schedule', () =>
                api.post(`/discussions/${id}/schedule/`, {
                  scheduled_at: new Date(when.replace(' ', 'T')).toISOString(),
                  duration_minutes: Number(duration) || 30,
                }),
              )
            }
          />
        </Card>
      ) : null}

      {isHelper && discussion.status === 'SCHEDULED' ? (
        <View style={{ marginTop: spacing.md }}>
          <Button
            label="Mark discussion complete"
            variant="secondary"
            loading={busy === 'complete'}
            onPress={() => act('complete', () => api.post(`/discussions/${id}/complete/`))}
          />
        </View>
      ) : null}
    </ScrollView>
  );
}
