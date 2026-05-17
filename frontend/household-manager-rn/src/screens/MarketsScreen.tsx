import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Card } from '@/components/Card';
import { FeedbackBanner, type FeedbackTone } from '@/components/FeedbackBanner';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { TopBar } from '@/components/TopBar';
import { useAuth } from '@/context/AuthContext';
import { useUnits } from '@/context/UnitsContext';
import { apiRequest } from '@/lib/api';
import type { SupermarketPrice } from '@/types/api';
import { colors, spacing } from '@/utils/theme';
import { getErrorMessage } from '@/utils/validation';

export default function MarketsScreen() {
  const { token } = useAuth();
  const { formatQuantity } = useUnits();
  const [ingredientName, setIngredientName] = useState('');
  const [city, setCity] = useState('');
  const [prices, setPrices] = useState<SupermarketPrice[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);

  async function load(showSuccess = false) {
    if (!token) {
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (ingredientName) params.set('ingredient_name', ingredientName);
      if (city) params.set('city', city);
      params.set('sort_by', 'price');
      const rows = await apiRequest<SupermarketPrice[]>(`/supermarket-prices?${params.toString()}`, { token });
      setPrices(rows);
      if (showSuccess) {
        setFeedback({ tone: 'success', message: `${rows.length} supermarket price results loaded.` });
      }
    } catch (error) {
      setFeedback({ tone: 'error', message: `Price search failed: ${getErrorMessage(error, 'Could not load supermarket prices.')}` });
    } finally {
      setLoading(false);
    }
  }

  useFocusEffect(useCallback(() => {
    load();
  }, [token]));

  return (
    <Screen>
      <TopBar title="Markets" rightActionLabel="Search" rightActionIcon="magnify" onRightAction={() => load(true)} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <FeedbackBanner
          tone={feedback?.tone}
          message={feedback?.message}
          onDismiss={feedback ? () => setFeedback(null) : undefined}
        />
        <Card>
          <Text style={styles.sectionTitle}>Search supermarkets by price</Text>
          <TextField label="Ingredient name" value={ingredientName} onChangeText={setIngredientName} />
          <TextField label="City" value={city} onChangeText={setCity} />
          <PrimaryButton label="Find cheapest offers" icon="magnify" onPress={() => load(true)} loading={loading} />
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>Price results</Text>
          {prices.map((price) => (
            <View key={price.id} style={styles.row}>
              <Text style={styles.rowTitle}>
                {price.ingredient_name} | {price.chain_name}
              </Text>
              <Text style={styles.rowMeta}>
                {price.price.toFixed(2)} EUR | {formatQuantity(price.package_quantity, price.package_unit, price.package_unit_allows_decimal)} {price.package_unit} | {price.city || 'No city'}
              </Text>
              <Text style={styles.rowMeta}>Price per unit: {Number(price.price_per_unit).toFixed(2)} EUR</Text>
            </View>
          ))}
          {!prices.length ? <Text style={styles.empty}>Search for an ingredient to compare supermarkets.</Text> : null}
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
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  row: {
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  rowTitle: {
    fontWeight: '900',
    color: colors.text,
  },
  rowMeta: {
    marginTop: 4,
    color: colors.muted,
  },
  empty: {
    color: colors.muted,
  },
});
