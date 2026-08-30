import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';

import { api } from '../api/client';
import { formatDate } from '../api/format';
import type { RequestSummary, StudentDashboard } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { RequestCard } from '../components/RequestCard';
import { Alert, Card, EmptyState, Loading, SectionHeading, styles } from '../components/ui';
import { colors, spacing } from '../theme';

interface HelperDashboard {
  assigned_count: number;
  upcoming_deadlines: RequestSummary[];
  requires_action: RequestSummary[];
}

function Stat({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <Card style={{ flex: 1 }}>
      <Text style={{ fontSize: 11, letterSpacing: 1, color: colors.muted, textTransform: 'uppercase' }}>
        {label}
      </Text>
      <Text style={{ fontSize: 26, fontWeight: '700', marginTop: 4, fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
      {hint ? <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }}>{hint}</Text> : null}
    </Card>
  );
}

export function DashboardScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();
  const isHelper = user?.role === 'HELPER';

  const [student, setStudent] = useState<StudentDashboard | null>(null);
  const [helper, setHelper] = useState<HelperDashboard | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      if (isHelper) {
        setHelper(await api.get<HelperDashboard>('/dashboard/helper/'));
      } else {
        setStudent(await api.get<StudentDashboard>('/dashboard/student/'));
      }
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isHelper]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const open = (item: RequestSummary) => navigation.navigate('RequestDetails', { id: item.id });

  if (loading) return <Loading />;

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

      <Text style={styles.h1}>
        {user?.full_name ? user.full_name.split(' ')[0] : 'Welcome'}
      </Text>
      <Text style={[styles.muted, { marginTop: 4, marginBottom: spacing.lg }]}>
        {isHelper ? 'Work assigned to you.' : 'Your requests and remaining allowance.'}
      </Text>

      {isHelper && helper ? (
        <>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Stat label="Open" value={helper.assigned_count} />
            <Stat label="Needs action" value={helper.requires_action.length} />
          </View>

          <View style={{ marginTop: spacing.lg }}>
            <SectionHeading>Needs action</SectionHeading>
            {helper.requires_action.length ? (
              helper.requires_action.map((item) => (
                <RequestCard key={item.id} item={item} onPress={() => open(item)} />
              ))
            ) : (
              <EmptyState title="Nothing waiting" hint="Requests needing a move appear here." />
            )}
          </View>

          <View style={{ marginTop: spacing.lg }}>
            <SectionHeading>Upcoming deadlines</SectionHeading>
            {helper.upcoming_deadlines.length ? (
              helper.upcoming_deadlines.map((item) => (
                <RequestCard key={item.id} item={item} onPress={() => open(item)} />
              ))
            ) : (
              <EmptyState title="No deadlines" />
            )}
          </View>
        </>
      ) : null}

      {!isHelper && student ? (
        <>
          {!student.subscription ? (
            <Alert tone="warn">
              You do not have an active plan yet. Choose one on the Plan tab before submitting work.
            </Alert>
          ) : null}

          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Stat label="Assignments" value={student.assignments_remaining} hint="remaining" />
            <Stat label="Projects" value={student.projects_remaining} hint="remaining" />
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
            <Stat label="In progress" value={student.active_request_count} />
            <Stat
              label="Earliest deadline"
              value={formatDate(student.earliest_deadline)}
              hint="you can request"
            />
          </View>

          <View style={{ marginTop: spacing.lg }}>
            <SectionHeading>Closing soon</SectionHeading>
            {student.upcoming_deadlines.length ? (
              student.upcoming_deadlines.map((item) => (
                <RequestCard key={item.id} item={item} onPress={() => open(item)} />
              ))
            ) : (
              <EmptyState
                title="Nothing in progress"
                hint="Submit a request and it will show up here."
              />
            )}
          </View>

          <View style={{ marginTop: spacing.lg }}>
            <SectionHeading>Recent</SectionHeading>
            {student.recent_requests.length ? (
              student.recent_requests.map((item) => (
                <RequestCard key={item.id} item={item} onPress={() => open(item)} />
              ))
            ) : (
              <EmptyState title="No requests yet" />
            )}
          </View>

          <Card style={{ marginTop: spacing.lg, backgroundColor: colors.neutralSoft }}>
            <SectionHeading>How this service works</SectionHeading>
            <Text style={styles.muted}>{student.integrity_notice}</Text>
          </Card>
        </>
      ) : null}
    </ScrollView>
  );
}
