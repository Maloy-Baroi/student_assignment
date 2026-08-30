import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';

import { api } from '../api/client';
import type { Paginated, RequestSummary } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { RequestCard } from '../components/RequestCard';
import { Alert, Button, EmptyState, Loading, styles } from '../components/ui';
import { colors, spacing } from '../theme';

const FILTERS = [
  { key: '', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'completed', label: 'Completed' },
] as const;

export function RequestsScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();
  const [items, setItems] = useState<RequestSummary[]>([]);
  const [filter, setFilter] = useState<string>('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const query = filter ? `?status=${filter}` : '';
      const page = await api.get<Paginated<RequestSummary>>(`/requests/${query}`);
      setItems(page.results);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <View style={styles.screen}>
      <View style={{ flexDirection: 'row', gap: spacing.xs, padding: spacing.md, paddingBottom: 0 }}>
        {FILTERS.map((option) => {
          const active = filter === option.key;
          return (
            <Pressable
              key={option.label}
              onPress={() => {
                setLoading(true);
                setFilter(option.key);
              }}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 3,
                backgroundColor: active ? colors.accent : colors.white,
                borderWidth: 1,
                borderColor: active ? colors.accent : colors.line,
              }}
            >
              <Text style={{ fontSize: 13, color: active ? colors.white : colors.muted }}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <Loading />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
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
          ListHeaderComponent={error ? <Alert>{error}</Alert> : null}
          renderItem={({ item }) => (
            <RequestCard
              item={item}
              onPress={() => navigation.navigate('RequestDetails', { id: item.id })}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              title="Nothing here"
              hint={
                user?.role === 'HELPER'
                  ? 'Requests assigned to you will appear here.'
                  : 'Submit a request to get started.'
              }
            />
          }
        />
      )}

      {user?.role === 'STUDENT' ? (
        <View style={{ padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.line }}>
          <Button label="New request" onPress={() => navigation.navigate('CreateRequest')} />
        </View>
      ) : null}
    </View>
  );
}
