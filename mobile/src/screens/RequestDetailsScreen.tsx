import { useFocusEffect } from '@react-navigation/native';
import * as DocumentPicker from 'expo-document-picker';
import React, { useCallback, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { ApiError, BASE_URL, api } from '../api/client';
import { formatDate, formatDateTime, formatFileSize } from '../api/format';
import type { Discussion, Paginated, RequestDetail, RequestStatus } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert, Button, Card, Field, Loading, SectionHeading, StatusBadge, styles } from '../components/ui';
import { colors, spacing } from '../theme';

/** Mirrors the server transition graph; the API remains authoritative. */
const HELPER_MOVES: Partial<Record<RequestStatus, { value: RequestStatus; label: string }[]>> = {
  ASSIGNED: [{ value: 'IN_PROGRESS', label: 'Start work' }],
  IN_PROGRESS: [{ value: 'READY_FOR_REVIEW', label: 'Hand back' }],
  DISCUSSION_REQUESTED: [{ value: 'READY_FOR_REVIEW', label: 'Hand back' }],
  DISCUSSION_SCHEDULED: [{ value: 'READY_FOR_REVIEW', label: 'Hand back' }],
  READY_FOR_REVIEW: [
    { value: 'IN_PROGRESS', label: 'Reopen' },
    { value: 'COMPLETED', label: 'Mark completed' },
  ],
};

export function RequestDetailsScreen({ route, navigation }: { route: any; navigation: any }) {
  const { id } = route.params as { id: string };
  const { user } = useAuth();
  const isHelper = user?.role === 'HELPER';

  const [detail, setDetail] = useState<RequestDetail | null>(null);
  const [discussions, setDiscussions] = useState<Discussion[]>([]);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [request, page] = await Promise.all([
        api.get<RequestDetail>(`/requests/${id}/`),
        api.get<Paginated<Discussion>>('/discussions/'),
      ]);
      setDetail(request);
      setDiscussions(page.results.filter((item) => item.request === request.id));
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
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

  async function pickAndUpload() {
    const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (picked.canceled || !picked.assets?.[0]) return;
    const asset = picked.assets[0];

    const form = new FormData();
    form.append('file', {
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType ?? 'application/octet-stream',
    } as unknown as Blob);
    if (isHelper) form.append('category', 'HELPER_MATERIAL');

    await act('upload', () => api.upload(`/requests/${id}/files/`, form));
  }

  if (loading) return <Loading />;
  if (!detail) return <View style={styles.screen}><Alert>{error || 'Not found.'}</Alert></View>;

  const moves = isHelper ? HELPER_MOVES[detail.status] ?? [] : [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
        />
      }
    >
      {error ? <Alert>{error}</Alert> : null}

      <Text style={{ fontVariant: ['tabular-nums'], fontSize: 13, color: colors.muted }}>
        {detail.reference_number}
      </Text>
      <Text style={[styles.h1, { marginTop: 4 }]}>{detail.title}</Text>
      <View style={{ marginTop: spacing.sm, marginBottom: spacing.lg }}>
        <StatusBadge status={detail.status} label={detail.status_display} />
      </View>

      <Card>
        {[
          ['Type', detail.request_type === 'PROJECT' ? 'Project' : 'Assignment'],
          ['Deadline', formatDate(detail.deadline)],
          [isHelper ? 'Student' : 'Helper', isHelper ? detail.student.display_name : detail.helper_name ?? 'Not assigned yet'],
        ].map(([label, value]) => (
          <View
            key={label}
            style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}
          >
            <Text style={styles.muted}>{label}</Text>
            <Text style={{ fontSize: 13, fontWeight: '500' }}>{value}</Text>
          </View>
        ))}
      </Card>

      <View style={{ marginTop: spacing.lg }}>
        <SectionHeading>The work</SectionHeading>
        <Text style={{ fontSize: 14, lineHeight: 21 }}>{detail.description}</Text>
      </View>

      <View style={{ marginTop: spacing.md }}>
        <SectionHeading>What was asked for</SectionHeading>
        <Text style={{ fontSize: 14, lineHeight: 21 }}>{detail.requirements}</Text>
      </View>

      {moves.length ? (
        <View style={{ marginTop: spacing.lg }}>
          <SectionHeading>Status</SectionHeading>
          <View style={{ gap: spacing.sm }}>
            {moves.map((move) => (
              <Button
                key={move.value}
                label={move.label}
                variant="secondary"
                loading={busy === move.value}
                onPress={() =>
                  act(move.value, () => api.post(`/requests/${id}/status/`, { status: move.value }))
                }
              />
            ))}
          </View>
        </View>
      ) : null}

      <View style={{ marginTop: spacing.lg }}>
        <SectionHeading>Files</SectionHeading>
        {detail.files.length ? (
          detail.files.map((file) => (
            <Pressable
              key={file.id}
              onPress={() => Linking.openURL(`${BASE_URL}${file.download_url}`)}
              style={{
                borderWidth: 1,
                borderColor: colors.line,
                borderRadius: 4,
                padding: spacing.md,
                marginBottom: spacing.sm,
                backgroundColor: colors.white,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '500' }} numberOfLines={1}>
                {file.original_filename}
              </Text>
              <Text style={[styles.muted, { marginTop: 3 }]}>
                {formatFileSize(file.file_size)} · {file.uploaded_by_name}
              </Text>
            </Pressable>
          ))
        ) : (
          <Text style={styles.muted}>No files attached yet.</Text>
        )}

        {detail.status !== 'COMPLETED' && detail.status !== 'CANCELLED' ? (
          <View style={{ marginTop: spacing.sm }}>
            <Button
              label="Attach a file"
              variant="secondary"
              loading={busy === 'upload'}
              onPress={pickAndUpload}
            />
          </View>
        ) : null}
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <SectionHeading>Discussion</SectionHeading>
        {discussions.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => navigation.navigate('DiscussionDetails', { id: item.id })}
            style={{
              borderWidth: 1,
              borderColor: colors.line,
              borderRadius: 4,
              padding: spacing.md,
              marginBottom: spacing.sm,
              backgroundColor: colors.white,
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: '500' }}>{item.status_display}</Text>
            <Text style={[styles.muted, { marginTop: 3 }]}>
              {item.scheduled_at ? formatDateTime(item.scheduled_at) : 'Waiting for a time'}
            </Text>
          </Pressable>
        ))}

        {!isHelper && detail.can_request_discussion ? (
          <Card style={{ marginTop: spacing.sm }}>
            <Field
              label="Ask for a call"
              value={reason}
              onChangeText={setReason}
              multiline
              placeholder="What would you like to talk through?"
            />
            <Button
              label="Request discussion"
              loading={busy === 'discussion'}
              disabled={reason.trim().length < 5}
              onPress={() =>
                act('discussion', async () => {
                  await api.post('/discussions/', { request: id, reason: reason.trim() });
                  setReason('');
                })
              }
            />
          </Card>
        ) : null}

        {!discussions.length && (isHelper || !detail.can_request_discussion) ? (
          <Text style={styles.muted}>No discussion has been requested.</Text>
        ) : null}
      </View>
    </ScrollView>
  );
}
