import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { RouteProp, useFocusEffect, useRoute } from '@react-navigation/native';

import { Card } from '@/components/Card';
import { FeedbackBanner, type FeedbackTone } from '@/components/FeedbackBanner';
import { Pill } from '@/components/Pill';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { TopBar } from '@/components/TopBar';
import { useAuth } from '@/context/AuthContext';
import { useUnits } from '@/context/UnitsContext';
import { apiRequest } from '@/lib/api';
import type { RootStackParamList } from '@/navigation';
import type { Recipe, ShoppingPlan } from '@/types/api';
import { colors, spacing } from '@/utils/theme';
import { getErrorMessage } from '@/utils/validation';

type DetailsRoute = RouteProp<RootStackParamList, 'RecipeDetails'>;

export default function RecipeDetailsScreen() {
  const route = useRoute<DetailsRoute>();
  const { token } = useAuth();
  const { formatQuantity } = useUnits();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [shoppingPlan, setShoppingPlan] = useState<ShoppingPlan | null>(null);
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [shoppingPlanError, setShoppingPlanError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);

  async function load(showSuccess = false) {
    const recipeId = Number(route.params?.recipeId);
    if (!token || !Number.isFinite(recipeId)) {
      setLoadError('Could not identify this recipe.');
      return;
    }
    setLoading(true);
    setLoadError(null);
    setShoppingPlanError(null);
    try {
      const detail = await apiRequest<Recipe>(`/recipes/${recipeId}`, { token });
      setRecipe(detail);
    } catch (error) {
      const message = getErrorMessage(error, 'Could not load recipe details.');
      setRecipe(null);
      setLoadError(message);
      setFeedback({ tone: 'error', message: `Recipe details could not load: ${message}` });
      setLoading(false);
      return;
    }

    try {
      const params = new URLSearchParams();
      if (route.params?.pantryId) params.set('pantry_id', String(route.params.pantryId));
      if (city) params.set('city', city);
      const queryString = params.toString();
      const plan = await apiRequest<ShoppingPlan>(`/recipes/${recipeId}/shopping-plan${queryString ? `?${queryString}` : ''}`, { token });
      setShoppingPlan(plan);
      if (showSuccess) {
        setFeedback({ tone: 'success', message: 'Shopping plan recalculated.' });
      }
    } catch (error) {
      setShoppingPlan(null);
      setShoppingPlanError(getErrorMessage(error, 'Could not load the shopping plan.'));
    } finally {
      setLoading(false);
    }
  }

  useFocusEffect(useCallback(() => {
    load();
  }, [route.params?.pantryId, route.params?.recipeId, token]));

  return (
    <Screen>
      <TopBar title="Recipe details" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <FeedbackBanner
          tone={feedback?.tone}
          message={feedback?.message}
          onDismiss={feedback ? () => setFeedback(null) : undefined}
        />
        {loading && !recipe ? <Text style={styles.empty}>Loading recipe details...</Text> : null}
        {loadError ? <Text style={styles.error}>{loadError}</Text> : null}
        {recipe ? (
          <>
            <Card>
              <Text style={styles.title}>{recipe.title}</Text>
              <Text style={styles.meta}>
                {recipe.cuisine_name || 'No cuisine'} | {recipe.author_username} | serves {recipe.servings}
              </Text>
              <Text style={styles.description}>{recipe.description || 'No description provided.'}</Text>
              <View style={styles.pillRow}>
                <Pill text={recipe.is_published ? 'Published' : 'Private'} />
                {recipe.dietary_restrictions?.map((restriction) => <Pill key={restriction.id} text={restriction.name} />)}
              </View>
            </Card>

            <Card>
              <Text style={styles.sectionTitle}>Ingredients and steps</Text>
              {recipe.ingredients?.map((ingredient) => (
                <Text key={`${ingredient.ingredient_id}-${ingredient.unit}`} style={styles.line}>
                  - {ingredient.ingredient_name}: {formatQuantity(ingredient.quantity, ingredient.unit, ingredient.unit_allows_decimal)} {ingredient.unit}
                </Text>
              ))}
              <Text style={[styles.sectionTitle, { marginTop: spacing.md }]}>Instructions</Text>
              <Text style={styles.description}>{recipe.instructions}</Text>
            </Card>

            <Card>
              <Text style={styles.sectionTitle}>Where to buy what is missing</Text>
              <TextField label="City filter" value={city} onChangeText={setCity} placeholder="Optional city" helperText="Optional. Recalculate after changing the city." />
              {shoppingPlanError ? <Text style={styles.error}>{shoppingPlanError}</Text> : null}
              {shoppingPlan?.missing_ingredients.length ? (
                <>
                  <Text style={[styles.sectionTitle, { marginTop: spacing.md }]}>Missing ingredients</Text>
                  {shoppingPlan.missing_ingredients.map((ingredient) => (
                    <Text key={ingredient.ingredient_id} style={styles.line}>
                      - {ingredient.ingredient_name}: need {formatQuantity(ingredient.missing_quantity, ingredient.unit, ingredient.unit_allows_decimal)} {ingredient.unit}
                    </Text>
                  ))}
                  <Text style={[styles.sectionTitle, { marginTop: spacing.md }]}>Cheapest sources</Text>
                  {shoppingPlan.ingredient_sources.map((source) => (
                    <View key={`${source.supermarket_id}-${source.ingredient_id}`} style={styles.sourceRow}>
                      <Text style={styles.sourceTitle}>
                        {source.ingredient_name} at {source.chain_name}
                      </Text>
                      <Text style={styles.sourceMeta}>
                        {source.estimated_cost.toFixed(2)} EUR | {source.city || 'No city'} | {source.product_name || 'Generic'}
                      </Text>
                    </View>
                  ))}
                  <Text style={[styles.sectionTitle, { marginTop: spacing.md }]}>Best supermarkets</Text>
                  {shoppingPlan.supermarkets.map((supermarket) => (
                    <View key={supermarket.supermarket_id} style={styles.sourceRow}>
                      <Text style={styles.sourceTitle}>{supermarket.chain_name}</Text>
                      <Text style={styles.sourceMeta}>
                        est. {supermarket.estimated_total_price.toFixed(2)} EUR | covers {supermarket.ingredients_available} ingredients
                      </Text>
                    </View>
                  ))}
                </>
              ) : (
                <Text style={styles.description}>Everything needed for this recipe is already covered by the selected pantry.</Text>
              )}
              <PrimaryButton label="Recalculate plan" icon="calculator-variant-outline" onPress={() => load(true)} loading={loading} />
            </Card>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: colors.text,
  },
  meta: {
    marginTop: 6,
    color: colors.muted,
  },
  description: {
    marginTop: spacing.sm,
    color: colors.text,
    lineHeight: 22,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.text,
  },
  pillRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
    marginTop: spacing.sm,
  },
  line: {
    marginTop: 8,
    color: colors.text,
  },
  sourceRow: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  sourceTitle: {
    fontWeight: '800',
    color: colors.text,
  },
  sourceMeta: {
    marginTop: 4,
    color: colors.muted,
  },
  empty: {
    color: colors.muted,
    lineHeight: 20,
  },
  error: {
    color: colors.danger,
    lineHeight: 20,
  },
});
