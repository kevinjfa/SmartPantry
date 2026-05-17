import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { AppModal } from '@/components/AppModal';
import { Card } from '@/components/Card';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DropdownField } from '@/components/DropdownField';
import { FeedbackBanner, type FeedbackTone } from '@/components/FeedbackBanner';
import { MultiSelectDropdownField } from '@/components/MultiSelectDropdownField';
import { Pill } from '@/components/Pill';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Screen } from '@/components/Screen';
import { SearchBar } from '@/components/SearchBar';
import { TextField } from '@/components/TextField';
import { TopBar } from '@/components/TopBar';
import { useAuth } from '@/context/AuthContext';
import { UnitSelectField } from '@/components/UnitSelectField';
import { apiRequest } from '@/lib/api';
import type { AppTabParamList, RootStackParamList } from '@/navigation';
import type { Cuisine, DietaryRestriction, Ingredient, Pantry, Recipe } from '@/types/api';
import { formatNumberInputValue, formatRelativePercent } from '@/utils/format';
import { colors, spacing } from '@/utils/theme';
import { getErrorMessage, hasText, isNonNegativeNumberText, isPositiveNumberText } from '@/utils/validation';

type RecipeDraftIngredient = {
  draftId: string;
  ingredientName: string;
  quantity: string;
  unit: string;
};

type RecipesNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<AppTabParamList, 'Recipes'>,
  NativeStackNavigationProp<RootStackParamList>
>;
const DEFAULT_UNIT_NAME = 'units';

export default function RecipesScreen() {
  const navigation = useNavigation<RecipesNavigation>();
  const { token, defaultPantryId, user } = useAuth();
  const [pantries, setPantries] = useState<Pantry[]>([]);
  const [selectedPantryId, setSelectedPantryId] = useState<number | null>(defaultPantryId ?? null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [cuisines, setCuisines] = useState<Cuisine[]>([]);
  const [dietaryRestrictions, setDietaryRestrictions] = useState<DietaryRestriction[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [query, setQuery] = useState('');
  const [mineOnly, setMineOnly] = useState(false);
  const [publishedOnly, setPublishedOnly] = useState(false);
  const [selectedCuisineId, setSelectedCuisineId] = useState('');
  const [selectedDietaryId, setSelectedDietaryId] = useState('');

  const [recipeModalVisible, setRecipeModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [pendingDeleteRecipe, setPendingDeleteRecipe] = useState<Recipe | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [servings, setServings] = useState('2');
  const [prepTime, setPrepTime] = useState('15');
  const [cookTime, setCookTime] = useState('20');
  const [formCuisineId, setFormCuisineId] = useState('');
  const [formDietaryIds, setFormDietaryIds] = useState<string[]>([]);
  const draftIngredientIdRef = useRef(0);
  const [draftIngredients, setDraftIngredients] = useState<RecipeDraftIngredient[]>(() => [createDraftIngredient()]);

  function showFeedback(tone: FeedbackTone, message: string) {
    setFeedback({ tone, message });
  }

  function reportError(context: string, error: unknown, fallback: string) {
    showFeedback('error', `${context}: ${getErrorMessage(error, fallback)}`);
  }

  function createDraftIngredient(overrides: Partial<Omit<RecipeDraftIngredient, 'draftId'>> = {}): RecipeDraftIngredient {
    draftIngredientIdRef.current += 1;
    return {
      draftId: `draft-ingredient-${draftIngredientIdRef.current}`,
      ingredientName: '',
      quantity: '1',
      unit: DEFAULT_UNIT_NAME,
      ...overrides,
    };
  }

  const filteredRecipes = useMemo(() => recipes, [recipes]);
  const pantryFilterOptions = useMemo(
    () =>
      pantries.map((pantry) => ({
        key: `recipe-pantry-${pantry.id}`,
        label: pantry.name,
        value: String(pantry.id),
        description: `${pantry.role} | ${pantry.item_count ?? 0} stock items`,
      })),
    [pantries]
  );
  const cuisineFilterOptions = useMemo(
    () => [
      { key: 'cuisine-filter-all', label: 'All cuisines', value: '' },
      ...cuisines.map((cuisine) => ({
        key: `cuisine-filter-${cuisine.id}`,
        label: cuisine.name,
        value: String(cuisine.id),
        description: cuisine.description ?? undefined,
      })),
    ],
    [cuisines]
  );
  const dietaryFilterOptions = useMemo(
    () => [
      { key: 'dietary-filter-all', label: 'All dietary restrictions', value: '' },
      ...dietaryRestrictions.map((restriction) => ({
        key: `dietary-filter-${restriction.id}`,
        label: restriction.name,
        value: String(restriction.id),
        description: restriction.description ?? undefined,
      })),
    ],
    [dietaryRestrictions]
  );
  const canSaveRecipe =
    hasText(title) &&
    hasText(instructions) &&
    isPositiveNumberText(servings) &&
    isNonNegativeNumberText(prepTime) &&
    isNonNegativeNumberText(cookTime) &&
    draftIngredients.every((entry) => !hasText(entry.ingredientName) || isPositiveNumberText(entry.quantity));
  const cuisineFormOptions = useMemo(
    () => [
      { key: 'cuisine-form-none', label: 'No cuisine', value: '' },
      ...cuisines.map((cuisine) => ({
        key: `cuisine-form-${cuisine.id}`,
        label: cuisine.name,
        value: String(cuisine.id),
        description: cuisine.description ?? undefined,
      })),
    ],
    [cuisines]
  );
  const dietaryFormOptions = useMemo(
    () =>
      dietaryRestrictions.map((restriction) => ({
        key: `dietary-form-${restriction.id}`,
        label: restriction.name,
        value: String(restriction.id),
        description: restriction.description ?? undefined,
      })),
    [dietaryRestrictions]
  );

  async function load(sessionToken = token, showSuccess = false) {
    if (!sessionToken) {
      return;
    }
    try {
      const [pantryRows, cuisineRows, dietaryRows, ingredientRows] = await Promise.all([
        apiRequest<Pantry[]>('/pantries', { token: sessionToken }),
        apiRequest<Cuisine[]>('/cuisines'),
        apiRequest<DietaryRestriction[]>('/dietary-restrictions'),
        apiRequest<Ingredient[]>('/ingredients'),
      ]);
      setPantries(pantryRows);
      setCuisines(cuisineRows);
      setDietaryRestrictions(dietaryRows);
      setIngredients(ingredientRows);

      const activePantryId = selectedPantryId ?? defaultPantryId ?? pantryRows[0]?.id ?? null;
      setSelectedPantryId(activePantryId);
      const params = new URLSearchParams();
      if (mineOnly) params.set('mine', 'true');
      if (publishedOnly) params.set('published_only', 'true');
      if (query) params.set('q', query);
      if (selectedCuisineId) params.set('cuisine_id', selectedCuisineId);
      if (selectedDietaryId) params.set('dietary_restriction_id', selectedDietaryId);
      if (activePantryId) params.set('pantry_id', String(activePantryId));
      const recipeRows = await apiRequest<Recipe[]>(`/recipes?${params.toString()}`, { token: sessionToken });
      setRecipes(recipeRows);
      if (showSuccess) {
        showFeedback('success', `${recipeRows.length} recipes loaded.`);
      }
    } catch (error) {
      reportError('Recipes could not load', error, 'Could not load recipes.');
    }
  }

  useFocusEffect(useCallback(() => {
    load();
  }, [defaultPantryId, mineOnly, publishedOnly, query, selectedCuisineId, selectedDietaryId, selectedPantryId, token]));

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setInstructions('');
    setServings('2');
    setPrepTime('15');
    setCookTime('20');
    setFormCuisineId('');
    setFormDietaryIds([]);
    setDraftIngredients([createDraftIngredient()]);
  }

  function closeRecipeModal() {
    setRecipeModalVisible(false);
    setFormError(null);
    resetForm();
  }

  function openCreateRecipeModal() {
    resetForm();
    setFormError(null);
    setRecipeModalVisible(true);
  }

  async function resolveIngredientId(name: string, unitValue: string, sessionToken: string) {
    const existing = ingredients.find((ingredient) => ingredient.name.toLowerCase() === name.trim().toLowerCase());
    if (existing) {
      return existing.id;
    }
    const created = await apiRequest<Ingredient>('/ingredients', {
      method: 'POST',
      token: sessionToken,
      body: {
        name: name.trim(),
        default_unit: unitValue,
        unit_type: 'unit',
      },
    });
    setIngredients((current) => [...current, created]);
    return created.id;
  }

  async function saveRecipe() {
    const sessionToken = token;
    if (!sessionToken) {
      return;
    }
    if (!hasText(title)) {
      setFormError('Enter a recipe title before saving.');
      return;
    }
    if (!hasText(instructions)) {
      setFormError('Enter recipe instructions before saving.');
      return;
    }
    if (!isPositiveNumberText(servings)) {
      setFormError('Servings must be a number greater than 0.');
      return;
    }
    if (!isNonNegativeNumberText(prepTime) || !isNonNegativeNumberText(cookTime)) {
      setFormError('Prep time and cook time must be 0 or greater.');
      return;
    }
    const invalidIngredient = draftIngredients.find((entry) => hasText(entry.ingredientName) && !isPositiveNumberText(entry.quantity));
    if (invalidIngredient) {
      setFormError('Ingredient quantities must be greater than 0.');
      return;
    }
    try {
      const payloadIngredients = [];
      for (const draft of draftIngredients.filter((entry) => entry.ingredientName.trim())) {
        const ingredientId = await resolveIngredientId(draft.ingredientName, draft.unit, sessionToken);
        payloadIngredients.push({
          ingredient_id: ingredientId,
          quantity: Number(draft.quantity),
          unit: draft.unit,
          is_optional: false,
          notes: null,
        });
      }
      const payload = {
        title: title.trim(),
        description: description || null,
        instructions: instructions.trim(),
        servings: Number(servings),
        prep_time_minutes: Number(prepTime),
        cook_time_minutes: Number(cookTime),
        cuisine_id: formCuisineId ? Number(formCuisineId) : null,
        dietary_restriction_ids: formDietaryIds.map((value) => Number(value)),
        is_published: false,
        ingredients: payloadIngredients,
      };
      if (editingId) {
        await apiRequest(`/recipes/${editingId}`, {
          method: 'PUT',
          token: sessionToken,
          body: payload,
        });
      } else {
        await apiRequest('/recipes', {
          method: 'POST',
          token: sessionToken,
          body: payload,
        });
      }
      const savedTitle = title.trim();
      const wasEditing = Boolean(editingId);
      closeRecipeModal();
      await load(sessionToken);
      showFeedback('success', wasEditing ? `"${savedTitle}" was updated.` : `"${savedTitle}" was created.`);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not save recipe.'));
    }
  }

  async function deleteRecipe(recipeId: number) {
    if (!token) {
      return;
    }
    const deletedRecipe = recipes.find((recipe) => recipe.id === recipeId);
    if (deletedRecipe?.user_id !== user?.id) {
      showFeedback('error', 'Only the recipe creator can delete this recipe.');
      return;
    }
    try {
      await apiRequest(`/recipes/${recipeId}`, { method: 'DELETE', token });
      setPendingDeleteRecipe(null);
      await load();
      showFeedback('success', `"${deletedRecipe?.title ?? 'Recipe'}" was deleted.`);
    } catch (error) {
      reportError('Delete recipe failed', error, 'Could not delete recipe.');
    }
  }

  async function togglePublish(recipe: Recipe) {
    if (!token) {
      return;
    }
    if (recipe.user_id !== user?.id) {
      showFeedback('error', 'Only the recipe creator can change publish status.');
      return;
    }
    try {
      await apiRequest(`/recipes/${recipe.id}/publish`, {
        method: 'POST',
        token,
        body: { is_published: !recipe.is_published },
      });
      await load();
      showFeedback('success', `"${recipe.title}" is now ${recipe.is_published ? 'private' : 'published'}.`);
    } catch (error) {
      reportError('Publish update failed', error, 'Could not update publish status.');
    }
  }

  function openRecipeDetails(recipe: Recipe) {
    const params = { recipeId: recipe.id, pantryId: selectedPantryId ?? undefined };
    const parentNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
    if (parentNavigation) {
      parentNavigation.navigate('RecipeDetails', params);
      return;
    }
    navigation.navigate('RecipeDetails', params);
  }

  async function startEdit(recipe: Recipe) {
    if (!token) {
      return;
    }
    if (recipe.user_id !== user?.id) {
      showFeedback('error', 'Only the recipe creator can edit this recipe.');
      return;
    }
    try {
      const detail = await apiRequest<Recipe>(`/recipes/${recipe.id}`, { token });
      setEditingId(detail.id);
      setTitle(detail.title);
      setDescription(detail.description || '');
      setInstructions(detail.instructions);
      setServings(formatNumberInputValue(detail.servings, false));
      setPrepTime(formatNumberInputValue(detail.prep_time_minutes ?? 0, false));
      setCookTime(formatNumberInputValue(detail.cook_time_minutes ?? 0, false));
      setFormCuisineId(detail.cuisine_id ? String(detail.cuisine_id) : '');
      setFormDietaryIds(detail.dietary_restrictions?.map((restriction) => String(restriction.id)) ?? []);
      setDraftIngredients(
        detail.ingredients?.length
          ? detail.ingredients.map((ingredient) => createDraftIngredient({
              ingredientName: ingredient.ingredient_name || '',
              quantity: formatNumberInputValue(ingredient.quantity, ingredient.unit_allows_decimal ?? true),
              unit: ingredient.unit,
            }))
          : [createDraftIngredient()]
      );
      setFormError(null);
      setRecipeModalVisible(true);
    } catch (error) {
      reportError('Load recipe failed', error, 'Could not load recipe details.');
    }
  }

  function updateDraftIngredient(index: number, patch: Partial<RecipeDraftIngredient>) {
    setDraftIngredients((current) =>
      current.map((entry, currentIndex) => (currentIndex === index ? { ...entry, ...patch } : entry))
    );
  }

  function removeDraftIngredient(index: number) {
    setDraftIngredients((current) => {
      if (current.length <= 1) {
        return current;
      }
      return current.filter((_, currentIndex) => currentIndex !== index);
    });
  }

  return (
    <Screen>
      <TopBar title="Recipes" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <FeedbackBanner
          tone={feedback?.tone}
          message={feedback?.message}
          onDismiss={feedback ? () => setFeedback(null) : undefined}
        />
        <Card style={styles.filterCard}>
          <Text style={styles.sectionTitle}>Search and filter</Text>
          <SearchBar value={query} onChangeText={setQuery} placeholder="Search by title or description" />
          <View style={styles.toggleRow}>
            <TouchableOpacity
              style={[styles.toggle, mineOnly && styles.toggleActive]}
              onPress={() => setMineOnly((value) => !value)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: mineOnly }}
              accessibilityLabel="My recipes only"
            >
              <Text style={styles.toggleText}>My recipes</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggle, publishedOnly && styles.toggleActive]}
              onPress={() => setPublishedOnly((value) => !value)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: publishedOnly }}
              accessibilityLabel="Published recipes only"
            >
              <Text style={styles.toggleText}>Published</Text>
            </TouchableOpacity>
          </View>
          <DropdownField
            label="Pantry match"
            value={selectedPantryId ? String(selectedPantryId) : ''}
            placeholder="Choose pantry"
            options={pantryFilterOptions}
            onChange={(value) => setSelectedPantryId(Number(value))}
            disabled={!pantryFilterOptions.length}
            stackOrder={5}
          />
          <DropdownField
            label="Cuisine"
            value={selectedCuisineId}
            placeholder="All cuisines"
            options={cuisineFilterOptions}
            onChange={setSelectedCuisineId}
            stackOrder={4}
          />
          <DropdownField
            label="Dietary restriction"
            value={selectedDietaryId}
            placeholder="All dietary restrictions"
            options={dietaryFilterOptions}
            onChange={setSelectedDietaryId}
            stackOrder={3}
          />
        </Card>

        <Card style={styles.catalogCard}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Recipe catalog</Text>
              <Text style={styles.sectionSubtitle}>
                {filteredRecipes.length} recipes | {cuisines.length} cuisines | {dietaryRestrictions.length} dietary tags
              </Text>
            </View>
            <View style={styles.headerAction}>
              <PrimaryButton label="New recipe" icon="plus" onPress={openCreateRecipeModal} />
            </View>
          </View>
          {filteredRecipes.map((recipe) => {
            const isCreator = recipe.user_id === user?.id;
            return (
              <View key={recipe.id} style={styles.recipeRow}>
                <TouchableOpacity
                  onPress={() => openRecipeDetails(recipe)}
                  style={{ flex: 1 }}
                >
                  <Text style={styles.recipeTitle}>{recipe.title}</Text>
                  <Text style={styles.recipeMeta}>
                    {recipe.cuisine_name || 'No cuisine'} | {recipe.author_username} | coverage {formatRelativePercent(recipe.coverage_ratio)}
                  </Text>
                  <View style={styles.pillRow}>
                    {recipe.feasible ? <Pill text="Feasible now" /> : <Pill text="Needs shopping" />}
                    <Pill text={recipe.is_published ? 'Published' : 'Private'} />
                  </View>
                </TouchableOpacity>
                {isCreator ? (
                  <View style={styles.buttonColumn}>
                    <PrimaryButton label="Edit" icon="pencil-outline" onPress={() => startEdit(recipe)} tone="ghost" />
                    <PrimaryButton
                      label={recipe.is_published ? 'Unpublish' : 'Publish'}
                      icon={recipe.is_published ? 'eye-off-outline' : 'earth'}
                      onPress={() => togglePublish(recipe)}
                    />
                    <PrimaryButton label="Delete" icon="delete-outline" onPress={() => setPendingDeleteRecipe(recipe)} tone="danger" />
                  </View>
                ) : null}
              </View>
            );
          })}
          {!filteredRecipes.length ? <Text style={styles.empty}>No recipes match the current filters.</Text> : null}
        </Card>
      </ScrollView>

      <AppModal
        visible={recipeModalVisible}
        title={editingId ? 'Edit recipe' : 'Create recipe'}
        description="Complete the required fields, then save the recipe."
        onClose={closeRecipeModal}
      >
        {formError ? <Text style={styles.formError}>{formError}</Text> : null}
        <TextField
          label="Title"
          value={title}
          onChangeText={setTitle}
          required
          errorText={formError && !hasText(title) ? 'Title is required.' : null}
        />
        <TextField label="Description" value={description} onChangeText={setDescription} />
        <TextField
          label="Instructions"
          value={instructions}
          onChangeText={setInstructions}
          multiline
          numberOfLines={5}
          style={{ minHeight: 120 }}
          required
          errorText={formError && !hasText(instructions) ? 'Instructions are required.' : null}
        />
        <TextField
          label="Servings"
          value={servings}
          onChangeText={setServings}
          keyboardType="numeric"
          required
          errorText={formError && !isPositiveNumberText(servings) ? 'Enter a number greater than 0.' : null}
        />
        <TextField
          label="Prep time"
          value={prepTime}
          onChangeText={setPrepTime}
          keyboardType="numeric"
          required
          helperText="Minutes. Use 0 if no prep time applies."
          errorText={formError && !isNonNegativeNumberText(prepTime) ? 'Enter 0 or a larger number.' : null}
        />
        <TextField
          label="Cook time"
          value={cookTime}
          onChangeText={setCookTime}
          keyboardType="numeric"
          required
          helperText="Minutes. Use 0 if no cook time applies."
          errorText={formError && !isNonNegativeNumberText(cookTime) ? 'Enter 0 or a larger number.' : null}
        />
        <DropdownField
          label="Cuisine"
          value={formCuisineId}
          placeholder="No cuisine"
          options={cuisineFormOptions}
          onChange={setFormCuisineId}
          stackOrder={4}
        />
        <MultiSelectDropdownField
          label="Dietary restrictions"
          values={formDietaryIds}
          placeholder="No dietary restrictions"
          options={dietaryFormOptions}
          onChange={setFormDietaryIds}
          stackOrder={3}
        />

        <View style={styles.modalSection}>
          <Text style={styles.modalSectionTitle}>Ingredients</Text>
          {draftIngredients.map((ingredient, index) => (
            <View
              key={ingredient.draftId}
              style={[styles.ingredientRow, { zIndex: (draftIngredients.length - index) * 10, elevation: (draftIngredients.length - index) * 10 }]}
            >
              <TextField label="Ingredient" value={ingredient.ingredientName} onChangeText={(value) => updateDraftIngredient(index, { ingredientName: value })} />
              <TextField
                label="Quantity"
                value={ingredient.quantity}
                onChangeText={(value) => updateDraftIngredient(index, { quantity: value })}
                keyboardType="numeric"
                errorText={formError && hasText(ingredient.ingredientName) && !isPositiveNumberText(ingredient.quantity) ? 'Enter a number greater than 0.' : null}
              />
              <UnitSelectField label="Unit" value={ingredient.unit} onChange={(value) => updateDraftIngredient(index, { unit: value })} stackOrder={6} />
              {draftIngredients.length > 1 ? (
                <PrimaryButton label="Remove ingredient" icon="minus-circle-outline" onPress={() => removeDraftIngredient(index)} tone="ghost" />
              ) : null}
            </View>
          ))}
          <PrimaryButton
            label="Add ingredient row"
            icon="plus"
            onPress={() => setDraftIngredients((current) => [...current, createDraftIngredient()])}
            tone="ghost"
          />
        </View>

        <Text style={styles.modalHint}>
          Available reference data: {cuisines.length} cuisines, {dietaryRestrictions.length} dietary restrictions.
        </Text>

        <View style={styles.modalActions}>
          <PrimaryButton
            label={editingId ? 'Save changes' : 'Create recipe'}
            icon={editingId ? 'content-save-outline' : 'plus'}
            onPress={saveRecipe}
            disabled={!canSaveRecipe}
          />
          <PrimaryButton label="Cancel" icon="close" onPress={closeRecipeModal} tone="ghost" />
        </View>
      </AppModal>
      <ConfirmDialog
        visible={Boolean(pendingDeleteRecipe)}
        title="Delete recipe?"
        message={`Delete "${pendingDeleteRecipe?.title ?? 'this recipe'}"?`}
        confirmLabel="Delete recipe"
        tone="danger"
        onConfirm={() => {
          if (pendingDeleteRecipe) {
            deleteRecipe(pendingDeleteRecipe.id);
          }
        }}
        onCancel={() => setPendingDeleteRecipe(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  filterCard: {
    position: 'relative',
    zIndex: 20,
    elevation: 20,
  },
  catalogCard: {
    position: 'relative',
    zIndex: 1,
    elevation: 1,
  },
  headerRow: {
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  headerAction: {
    minWidth: 96,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  sectionSubtitle: {
    color: colors.muted,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginVertical: spacing.sm,
  },
  toggle: {
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  toggleActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  toggleText: {
    fontWeight: '800',
    color: colors.text,
  },
  recipeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingVertical: spacing.sm,
  },
  recipeTitle: {
    fontWeight: '900',
    color: colors.text,
    fontSize: 15,
  },
  recipeMeta: {
    marginTop: 4,
    color: colors.muted,
  },
  pillRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
    marginTop: spacing.sm,
  },
  buttonColumn: {
    width: 128,
    gap: 8,
  },
  empty: {
    color: colors.muted,
  },
  modalSection: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  modalSectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '900',
  },
  ingredientRow: {
    gap: spacing.sm,
    position: 'relative',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  modalHint: {
    color: colors.muted,
  },
  formError: {
    color: colors.danger,
    fontWeight: '800',
    lineHeight: 20,
  },
  modalActions: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
