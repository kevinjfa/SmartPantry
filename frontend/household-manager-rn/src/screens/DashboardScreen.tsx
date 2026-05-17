import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

import { Card } from '@/components/Card';
import { FeedbackBanner, type FeedbackTone } from '@/components/FeedbackBanner';
import { Pill } from '@/components/Pill';
import { Screen } from '@/components/Screen';
import { TopBar } from '@/components/TopBar';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import type { AppTabParamList } from '@/navigation';
import type { NotificationItem, Pantry, Recipe } from '@/types/api';
import { formatRelativePercent } from '@/utils/format';
import { colors, spacing } from '@/utils/theme';
import { getErrorMessage } from '@/utils/validation';

export default function DashboardScreen() {
  const navigation = useNavigation<BottomTabNavigationProp<AppTabParamList, 'Overview'>>();
  const { token, defaultPantryId, user } = useAuth();
  const [pantries, setPantries] = useState<Pantry[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [feasible, setFeasible] = useState<Recipe[]>([]);
  const [recommended, setRecommended] = useState<Recipe[]>([]);
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);

  async function load(showSuccess = false) {
    if (!token) {
      return;
    }
    try {
      const [pantryRows, notificationRows] = await Promise.all([
        apiRequest<Pantry[]>('/pantries', { token }),
        apiRequest<NotificationItem[]>('/notifications?unread_only=true', { token }),
      ]);
      setPantries(pantryRows);
      setNotifications(notificationRows);

      const activePantryId = defaultPantryId ?? pantryRows[0]?.id;
      if (activePantryId) {
        const [feasibleRows, recommendedRows] = await Promise.all([
          apiRequest<Recipe[]>(`/pantries/${activePantryId}/feasible-recipes`, { token }),
          apiRequest<Recipe[]>(`/pantries/${activePantryId}/recommended-recipes`, { token }),
        ]);
        setFeasible(feasibleRows);
        setRecommended(recommendedRows.slice(0, 5));
      } else {
        setFeasible([]);
        setRecommended([]);
      }
      if (showSuccess) {
        setFeedback({ tone: 'success', message: 'Overview refreshed.' });
      }
    } catch (error) {
      setFeedback({ tone: 'error', message: `Dashboard could not load: ${getErrorMessage(error, 'Could not load dashboard.')}` });
    }
  }

  useFocusEffect(useCallback(() => {
    load();
  }, [defaultPantryId, token]));

  function formatNotificationLabel(notification: NotificationItem) {
    if (notification.type === 'expiring_soon' && notification.message.toLowerCase().includes('expired')) {
      return 'Expired';
    }
    const label = notification.type.replace('_', ' ');
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  function openNotification(notification: NotificationItem) {
    if (!notification.pantry_item_id && !notification.pantry_id && !notification.ingredient_name) {
      navigation.navigate('Pantry');
      return;
    }
    navigation.navigate('Pantry', {
      pantryId: notification.pantry_id ?? undefined,
      pantryItemId: notification.pantry_item_id ?? undefined,
      ingredientName: notification.ingredient_name ?? undefined,
      highlightToken: Date.now(),
    });
  }

  return (
    <Screen>
      <TopBar title="Overview" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <FeedbackBanner
          tone={feedback?.tone}
          message={feedback?.message}
          onDismiss={feedback ? () => setFeedback(null) : undefined}
        />
        <View style={styles.hero}>
          <Text style={styles.title}>Welcome back, {user?.full_name || user?.username}.</Text>
          <Text style={styles.subtitle}>
            Track low stock, feasible meals, recommended recipes and shared pantry activity from the same dashboard.
          </Text>
        </View>

        <View style={styles.grid}>
          <Card style={styles.gridCard}>
            <Text style={styles.cardLabel}>Pantries</Text>
            <Text style={styles.cardValue}>{pantries.length}</Text>
            <Pill text={`${pantries.reduce((sum, pantry) => sum + (pantry.item_count ?? 0), 0)} tracked items`} />
          </Card>
          <Card style={styles.gridCard}>
            <Text style={styles.cardLabel}>Unread alerts</Text>
            <Text style={styles.cardValue}>{notifications.length}</Text>
            <Pill text={notifications.length ? 'Needs review' : 'All clear'} />
          </Card>
          <Card style={styles.gridCard}>
            <Text style={styles.cardLabel}>Cook now</Text>
            <Text style={styles.cardValue}>{feasible.length}</Text>
            <Pill text="Feasible recipes" />
          </Card>
          <Card style={styles.gridCard}>
            <Text style={styles.cardLabel}>Shared spaces</Text>
            <Text style={styles.cardValue}>{pantries.filter((pantry) => pantry.role !== 'owner').length}</Text>
            <Pill text="Exports live in Pantry" />
          </Card>
        </View>

        <Card>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Inventory notifications</Text>
            <Pill text={notifications.length ? `${notifications.length} unread` : 'No unread alerts'} />
          </View>
          {notifications.length ? (
            notifications.slice(0, 4).map((notification) => (
              <TouchableOpacity
                key={notification.id}
                style={styles.row}
                activeOpacity={0.82}
                onPress={() => openNotification(notification)}
                accessibilityRole="button"
                accessibilityLabel={`Open notification: ${notification.message}`}
              >
                <Text style={styles.rowTitle}>{formatNotificationLabel(notification)}</Text>
                <Text style={styles.rowBody}>{notification.message}</Text>
                <Text style={styles.linkHint}>Open in Pantry</Text>
              </TouchableOpacity>
            ))
          ) : (
            <Text style={styles.empty}>No low-stock, expiring, expired or invite notifications right now.</Text>
          )}
        </Card>

        <Card>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recommended from your pantry</Text>
            <Pill text={recommended.length ? `${recommended.length} matches` : 'No matches yet'} />
          </View>
          {recommended.length ? (
            recommended.map((recipe) => (
              <View key={recipe.id} style={styles.row}>
                <Text style={styles.rowTitle}>{recipe.title}</Text>
                <Text style={styles.rowBody}>
                  {recipe.cuisine_name || 'No cuisine'} | coverage {formatRelativePercent(recipe.coverage_ratio)}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.empty}>Add more pantry ingredients or publish recipes to improve recommendations.</Text>
          )}
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  hero: {
    paddingTop: spacing.sm,
    gap: 8,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    color: colors.text,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  gridCard: {
    width: '47%',
    gap: 8,
  },
  cardLabel: {
    fontSize: 13,
    color: colors.muted,
    fontWeight: '700',
  },
  cardValue: {
    fontSize: 28,
    fontWeight: '900',
    color: colors.text,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.text,
  },
  row: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
  },
  rowBody: {
    marginTop: 4,
    fontSize: 13,
    color: colors.muted,
  },
  linkHint: {
    marginTop: 6,
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  empty: {
    color: colors.muted,
    lineHeight: 20,
  },
});
