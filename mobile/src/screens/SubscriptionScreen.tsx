import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { ApiError, api } from '../api/client';
import { formatDate } from '../api/format';
import type { Plan, Subscription } from '../api/types';
import { Alert, Button, Card, Loading, SectionHeading, styles } from '../components/ui';
import { colors, spacing } from '../theme';

export function SubscriptionScreen() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [current, setCurrent] = useState<Subscription | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [planList, active] = await Promise.all([
        api.get<{ plans: Plan[] }>('/plans/'),
        api.get<{ subscription: Subscription | null }>('/subscriptions/current/'),
      ]);
      setPlans(planList.plans);
      setCurrent(active.subscription);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function choose(plan: Plan) {
    setBusy(plan.code);
    setError('');
    setMessage('');
    try {
      await api.post('/subscriptions/', { plan: plan.code });
      setMessage(
        plan.requires_quote
          ? 'Request received. We will contact you with a quote.'
          : 'Plan reserved. It activates once payment is confirmed.',
      );
      await load();
    } catch (caught) {
      const apiError = caught as ApiError;
      setError(apiError.errors.detail?.[0] ?? apiError.message);
    } finally {
      setBusy('');
    }
  }

  if (loading) return <Loading />;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {error ? <Alert>{error}</Alert> : null}
      {message ? <Alert tone="warn">{message}</Alert> : null}

      {current ? (
        <Card style={{ marginBottom: spacing.lg }}>
          <SectionHeading>Current plan</SectionHeading>
          <Text style={{ fontSize: 17, fontWeight: '700' }}>{current.plan_name}</Text>
          <Text style={[styles.muted, { marginTop: 2 }]}>
            {current.status}
            {current.end_date ? ` · renews ${formatDate(current.end_date)}` : ''}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.lg, marginTop: spacing.md }}>
            <View>
              <Text style={styles.muted}>Assignments left</Text>
              <Text style={{ fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                {current.assignments_remaining}
                <Text style={{ fontSize: 13, color: colors.muted }}> / {current.assignment_limit}</Text>
              </Text>
            </View>
            <View>
              <Text style={styles.muted}>Projects left</Text>
              <Text style={{ fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                {current.projects_remaining}
                <Text style={{ fontSize: 13, color: colors.muted }}> / {current.project_limit}</Text>
              </Text>
            </View>
          </View>
        </Card>
      ) : null}

      <SectionHeading>{current ? 'Other plans' : 'Choose a plan'}</SectionHeading>

      {plans.map((plan) => (
        <Card key={plan.code} style={{ marginBottom: spacing.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text style={{ fontSize: 16, fontWeight: '700' }}>{plan.name}</Text>
            <Text style={{ fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
              {plan.display_price}
            </Text>
          </View>
          <Text style={[styles.muted, { marginTop: 4 }]}>{plan.summary}</Text>

          <View style={{ marginTop: spacing.sm, marginBottom: spacing.md }}>
            {plan.benefits.map((benefit) => (
              <Text key={benefit} style={[styles.muted, { marginTop: 3 }]}>
                · {benefit}
              </Text>
            ))}
          </View>

          <Button
            label={plan.requires_quote ? 'Request a quote' : 'Choose this plan'}
            variant={current ? 'secondary' : 'primary'}
            loading={busy === plan.code}
            onPress={() => choose(plan)}
          />
        </Card>
      ))}
    </ScrollView>
  );
}
