import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { RouteProp, useFocusEffect, useRoute } from '@react-navigation/native';

import { AppModal } from '@/components/AppModal';
import { Card } from '@/components/Card';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DropdownField } from '@/components/DropdownField';
import { FeedbackBanner, type FeedbackTone } from '@/components/FeedbackBanner';
import { Pill } from '@/components/Pill';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Screen } from '@/components/Screen';
import { SearchBar } from '@/components/SearchBar';
import { TextField } from '@/components/TextField';
import { TopBar } from '@/components/TopBar';
import { useAuth } from '@/context/AuthContext';
import { useUnits } from '@/context/UnitsContext';
import { UnitSelectField } from '@/components/UnitSelectField';
import { apiRequest } from '@/lib/api';
import { downloadExportFile, waitForExportJob } from '@/lib/exports';
import type { AppTabParamList } from '@/navigation';
import type { ExportJob, Ingredient, IngredientCategory, Pantry, PantryInvitation, PantryItem, PantryMember } from '@/types/api';
import { formatDate, formatNumberInputValue, toFiniteNumber } from '@/utils/format';
import { colors, spacing } from '@/utils/theme';
import { getErrorMessage, hasText, isNonNegativeNumberText, isOptionalIsoDateText, isPositiveNumberText } from '@/utils/validation';

type PantryModal = 'createPantry' | 'createItem' | 'editItem' | 'createInvite' | 'addMember' | null;
type PantryRoute = RouteProp<AppTabParamList, 'Pantry'>;
const DEFAULT_UNIT_NAME = 'units';

export default function PantryScreen() {
  const route = useRoute<PantryRoute>();
  const { token, defaultPantryId, user } = useAuth();
  const { formatQuantity } = useUnits();
  const [pantries, setPantries] = useState<Pantry[]>([]);
  const [selectedPantryId, setSelectedPantryId] = useState<number | null>(route.params?.pantryId ?? defaultPantryId ?? null);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [ingredientCategories, setIngredientCategories] = useState<IngredientCategory[]>([]);
  const [items, setItems] = useState<PantryItem[]>([]);
  const [members, setMembers] = useState<PantryMember[]>([]);
  const [invitations, setInvitations] = useState<PantryInvitation[]>([]);
  const [users, setUsers] = useState<Array<{ id: number; username: string; email: string }>>([]);
  const [query, setQuery] = useState(route.params?.ingredientName ?? '');
  const [highlightedPantryItemId, setHighlightedPantryItemId] = useState<number | null>(route.params?.pantryItemId ?? null);

  const [activeModal, setActiveModal] = useState<PantryModal>(null);
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);
  const [pendingDeleteItem, setPendingDeleteItem] = useState<PantryItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);

  const [newPantryName, setNewPantryName] = useState('');
  const [ingredientName, setIngredientName] = useState('');
  const [ingredientCategory, setIngredientCategory] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState(DEFAULT_UNIT_NAME);
  const [threshold, setThreshold] = useState('1');
  const [expirationDate, setExpirationDate] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [invitedEmail, setInvitedEmail] = useState('');
  const [exportingPantryId, setExportingPantryId] = useState<number | null>(null);

  function showFeedback(tone: FeedbackTone, message: string) {
    setFeedback({ tone, message });
  }

  function reportError(context: string, error: unknown, fallback: string) {
    showFeedback('error', `${context}: ${getErrorMessage(error, fallback)}`);
  }

  const filteredItems = useMemo(() => {
    const lowered = query.trim().toLowerCase();
    if (!lowered) {
      return items;
    }
    return items.filter(
      (item) =>
        item.ingredient_name.toLowerCase().includes(lowered) ||
        (item.category || '').toLowerCase().includes(lowered)
    );
  }, [items, query]);

  async function loadPantries(showSuccess = false) {
    if (!token) {
      return;
    }
    const pantryRows = await apiRequest<Pantry[]>('/pantries', { token });
    setPantries(pantryRows);
    const preferredPantryId = route.params?.pantryId ?? selectedPantryId ?? defaultPantryId ?? pantryRows[0]?.id ?? null;
    setSelectedPantryId(preferredPantryId);
    if (!preferredPantryId) {
      return;
    }
    const [ingredientRows, categoryRows, itemRows, memberRows, invitationRows, userRows] = await Promise.all([
      apiRequest<Ingredient[]>('/ingredients', { token }),
      apiRequest<IngredientCategory[]>('/ingredient-categories', { token }),
      apiRequest<PantryItem[]>(`/pantries/${preferredPantryId}/items`, { token }),
      apiRequest<PantryMember[]>(`/pantries/${preferredPantryId}/members`, { token }),
      apiRequest<PantryInvitation[]>(`/pantries/${preferredPantryId}/invitations`, { token }),
      apiRequest<Array<{ id: number; username: string; email: string }>>('/users', { token }),
    ]);
    setIngredients(ingredientRows);
    setIngredientCategories(categoryRows);
    setItems(itemRows);
    setMembers(memberRows);
    setInvitations(invitationRows);
    setUsers(userRows);
    if (showSuccess) {
      showFeedback('success', 'Pantry data refreshed.');
    }
  }

  useFocusEffect(useCallback(() => {
    loadPantries().catch((error) => {
      reportError('Pantry could not load', error, 'Could not load pantry data.');
    });
  }, [defaultPantryId, route.params?.pantryId, token]));

  useEffect(() => {
    if (route.params?.pantryId) {
      setSelectedPantryId(route.params.pantryId);
    }
    if (route.params?.ingredientName) {
      setQuery(route.params.ingredientName);
    }
    if (!route.params?.pantryItemId) {
      setHighlightedPantryItemId(null);
      return;
    }

    setHighlightedPantryItemId(route.params.pantryItemId);
    const timeoutId = setTimeout(() => {
      setHighlightedPantryItemId(null);
    }, 2500);

    return () => clearTimeout(timeoutId);
  }, [route.params?.highlightToken, route.params?.ingredientName, route.params?.pantryId, route.params?.pantryItemId]);

  useEffect(() => {
    if (!selectedPantryId || !token) {
      return;
    }
    Promise.all([
      apiRequest<PantryItem[]>(`/pantries/${selectedPantryId}/items`, { token }),
      apiRequest<PantryMember[]>(`/pantries/${selectedPantryId}/members`, { token }),
      apiRequest<PantryInvitation[]>(`/pantries/${selectedPantryId}/invitations`, { token }),
    ])
      .then(([itemRows, memberRows, invitationRows]) => {
        setItems(itemRows);
        setMembers(memberRows);
        setInvitations(invitationRows);
      })
      .catch((error) => {
        reportError('Pantry switch failed', error, 'Could not switch pantry.');
      });
  }, [selectedPantryId, token]);

  function resetPantryForm() {
    setNewPantryName('');
  }

  function resetItemForm() {
    setEditingItem(null);
    setIngredientName('');
    setIngredientCategory('');
    setQuantity('1');
    setUnit(DEFAULT_UNIT_NAME);
    setThreshold('1');
    setExpirationDate('');
  }

  function resetInviteForm() {
    setInvitedEmail('');
  }

  function resetMemberForm() {
    setSelectedUserId('');
  }

  function closeModal() {
    setActiveModal(null);
    setFormError(null);
    resetPantryForm();
    resetItemForm();
    resetInviteForm();
    resetMemberForm();
  }

  function openCreatePantryModal() {
    resetPantryForm();
    setFormError(null);
    setActiveModal('createPantry');
  }

  function openCreateItemModal() {
    resetItemForm();
    setFormError(null);
    setActiveModal('createItem');
  }

  function openEditItemModal(item: PantryItem) {
    setEditingItem(item);
    setIngredientName(item.ingredient_name);
    setIngredientCategory(item.category || '');
    setQuantity(formatNumberInputValue(item.quantity, item.unit_allows_decimal ?? true));
    setUnit(item.unit);
    setThreshold(formatNumberInputValue(item.low_stock_threshold ?? 1, item.unit_allows_decimal ?? true));
    setExpirationDate(item.expiration_date || '');
    setFormError(null);
    setActiveModal('editItem');
  }

  function openInviteModal() {
    resetInviteForm();
    setFormError(null);
    setActiveModal('createInvite');
  }

  function openMemberModal() {
    resetMemberForm();
    setFormError(null);
    setActiveModal('addMember');
  }

  async function createPantry() {
    if (!token) {
      return;
    }
    if (!hasText(newPantryName)) {
      setFormError('Enter a pantry name before creating it.');
      return;
    }
    try {
      const created = await apiRequest<Pantry>('/pantries', {
        method: 'POST',
        token,
        body: { name: newPantryName.trim() },
      });
      setSelectedPantryId(created.id);
      closeModal();
      await loadPantries();
      showFeedback('success', `Pantry "${created.name}" was created and selected.`);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not create pantry.'));
    }
  }

  async function saveItem() {
    if (!token || !selectedPantryId) {
      return;
    }
    if (activeModal === 'createItem' && !ingredientName.trim()) {
      setFormError('Enter an ingredient name before saving the stock item.');
      return;
    }
    if (!isPositiveNumberText(quantity)) {
      setFormError('Quantity must be a number greater than 0.');
      return;
    }
    if (!isNonNegativeNumberText(threshold)) {
      setFormError('Low-stock threshold must be 0 or greater.');
      return;
    }
    if (!isOptionalIsoDateText(expirationDate)) {
      setFormError('Use the date format YYYY-MM-DD, or leave the expiration date empty.');
      return;
    }
    try {
      const wasEditing = activeModal === 'editItem';
      if (activeModal === 'editItem' && editingItem) {
        await apiRequest(`/pantries/${selectedPantryId}/items/${editingItem.id}`, {
          method: 'PUT',
          token,
          body: {
            quantity: Number(quantity),
            unit,
            low_stock_threshold: Number(threshold),
            expiration_date: expirationDate || null,
          },
        });
      } else {
        let ingredient = ingredients.find((entry) => entry.name.toLowerCase() === ingredientName.trim().toLowerCase());
        if (!ingredient) {
          ingredient = await apiRequest<Ingredient>('/ingredients', {
            method: 'POST',
            token,
            body: {
              name: ingredientName.trim(),
              category: ingredientCategory || null,
              unit_type: 'unit',
              default_unit: unit,
            },
          });
          setIngredients((current) => [...current, ingredient as Ingredient]);
        }
        await apiRequest(`/pantries/${selectedPantryId}/items`, {
          method: 'POST',
          token,
          body: {
            ingredient_id: ingredient.id,
            quantity: Number(quantity),
            unit,
            low_stock_threshold: Number(threshold),
            expiration_date: expirationDate || null,
          },
        });
      }
      closeModal();
      await loadPantries();
      showFeedback('success', wasEditing ? 'Stock item changes were saved.' : `"${ingredientName.trim()}" was added to stock.`);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not save stock item.'));
    }
  }

  async function deleteItem(itemId: number) {
    if (!token || !selectedPantryId) {
      return;
    }
    try {
      const deletedItem = items.find((item) => item.id === itemId);
      await apiRequest(`/pantries/${selectedPantryId}/items/${itemId}`, { method: 'DELETE', token });
      setPendingDeleteItem(null);
      await loadPantries();
      showFeedback('success', `"${deletedItem?.ingredient_name ?? 'Stock item'}" was deleted.`);
    } catch (error) {
      reportError('Delete stock failed', error, 'Could not delete stock item.');
    }
  }

  async function addMember() {
    if (!token || !selectedPantryId || !selectedUserId) {
      setFormError('Choose a user before adding a member.');
      return;
    }
    try {
      await apiRequest(`/pantries/${selectedPantryId}/members`, {
        method: 'POST',
        token,
        body: {
          user_id: Number(selectedUserId),
          role: 'editor',
        },
      });
      closeModal();
      await loadPantries();
      const addedUser = users.find((entry) => entry.id === Number(selectedUserId));
      showFeedback('success', `${addedUser?.username ?? 'Member'} was added as an editor.`);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not add pantry member.'));
    }
  }

  async function createInvitation() {
    if (!token || !selectedPantryId) {
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invitedEmail.trim())) {
      setFormError('Enter a valid email address before creating the invite.');
      return;
    }
    try {
      await apiRequest(`/pantries/${selectedPantryId}/invitations`, {
        method: 'POST',
        token,
        body: {
          invited_email: invitedEmail.trim(),
          role: 'viewer',
        },
      });
      closeModal();
      await loadPantries();
      showFeedback('success', `${invitedEmail.trim()} was added to the pantry.`);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not create pantry invitation.'));
    }
  }

  async function exportPantry(pantryId: number) {
    if (!token || exportingPantryId === pantryId) {
      return;
    }
    try {
      setExportingPantryId(pantryId);
      const job = await apiRequest<ExportJob>(`/pantries/${pantryId}/exports`, {
        method: 'POST',
        token,
        body: { format: 'csv' },
      });
      const completedJob = await waitForExportJob(job.id, token);
      await downloadExportFile(completedJob, token);
      await loadPantries();
      showFeedback('success', 'CSV export completed and downloaded.');
    } catch (error) {
      reportError('Export failed', error, 'Could not export this pantry.');
    } finally {
      setExportingPantryId(null);
    }
  }

  const selectedPantry = pantries.find((pantry) => pantry.id === selectedPantryId);
  const canEdit = Boolean(selectedPantry) && selectedPantry?.role !== 'viewer';
  const canCreatePantry = hasText(newPantryName);
  const canSaveItem =
    Boolean(selectedPantryId) &&
    Boolean(canEdit) &&
    (activeModal !== 'createItem' || hasText(ingredientName)) &&
    isPositiveNumberText(quantity) &&
    isNonNegativeNumberText(threshold) &&
    isOptionalIsoDateText(expirationDate);
  const canCreateInvite = Boolean(selectedPantryId) && Boolean(canEdit) && hasText(invitedEmail);
  const canAddMember = Boolean(selectedPantryId) && Boolean(canEdit) && hasText(selectedUserId);
  const ingredientCategoryOptions = useMemo(
    () => [
      { key: 'ingredient-category-none', label: 'No category', value: '' },
      ...ingredientCategories.map((category) => ({
        key: `ingredient-category-${category.id}`,
        label: category.name,
        value: category.name,
        description: category.description ?? undefined,
      })),
    ],
    [ingredientCategories]
  );
  const memberOptions = useMemo(
    () => [
      { key: 'member-none', label: 'Choose a user', value: '' },
      ...users.map((entry) => ({
        key: `member-${entry.id}`,
        label: entry.username,
        value: String(entry.id),
        description: entry.email,
      })),
    ],
    [users]
  );

  return (
    <Screen>
      <TopBar title="Pantry" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <FeedbackBanner
          tone={feedback?.tone}
          message={feedback?.message}
          onDismiss={feedback ? () => setFeedback(null) : undefined}
        />
        <Card>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Your pantries</Text>
              <Text style={styles.sectionSubtitle}>Active pantry: {selectedPantry?.name ?? 'none selected'}.</Text>
            </View>
            <View style={styles.headerAction}>
              <PrimaryButton label="New pantry" icon="plus" onPress={openCreatePantryModal} />
            </View>
          </View>
          <View style={styles.wrap}>
            {pantries.map((pantry) => (
              <View key={pantry.id} style={[styles.selector, pantry.id === selectedPantryId && styles.selectorActive]}>
                <View style={styles.selectorHeader}>
                  <TouchableOpacity
                    style={styles.selectorInfo}
                    onPress={() => setSelectedPantryId(pantry.id)}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={`Open pantry ${pantry.name}`}
                    accessibilityState={{ selected: pantry.id === selectedPantryId }}
                  >
                    <Text style={[styles.selectorTitle, pantry.id === selectedPantryId && styles.selectorTitleActive]}>
                      {pantry.name}
                    </Text>
                  </TouchableOpacity>
                  <View style={styles.selectorActions}>
                    {pantry.id !== selectedPantryId ? (
                      <PrimaryButton label="Open" icon="folder-open-outline" onPress={() => setSelectedPantryId(pantry.id)} tone="ghost" />
                    ) : null}
                    <PrimaryButton
                      label="Download CSV"
                      icon="download"
                      onPress={() => exportPantry(pantry.id)}
                      loading={exportingPantryId === pantry.id}
                    />
                  </View>
                </View>
                <Text style={styles.selectorMeta}>
                  {pantry.role} | {pantry.item_count ?? 0} stock items
                </Text>
              </View>
            ))}
            {!pantries.length ? <Text style={styles.empty}>No pantries are available yet.</Text> : null}
          </View>
        </Card>

        <Card>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Stock inventory</Text>
              <Text style={styles.sectionSubtitle}>{filteredItems.length} visible stock items.</Text>
            </View>
            <View style={styles.headerAction}>
              <PrimaryButton label="New item" icon="plus" onPress={openCreateItemModal} disabled={!selectedPantryId || !canEdit} />
            </View>
          </View>
          <SearchBar value={query} onChangeText={setQuery} placeholder="Search stock by ingredient or category" />
          <View style={styles.list}>
            {filteredItems.map((item) => {
              const quantityValue = toFiniteNumber(item.quantity);
              const thresholdValue = toFiniteNumber(item.low_stock_threshold);
              const isLow =
                quantityValue !== null &&
                thresholdValue !== null &&
                quantityValue <= thresholdValue;
              const isHighlighted = item.id === highlightedPantryItemId;
              return (
                <View key={item.id} style={[styles.itemRow, isHighlighted && styles.itemRowHighlighted]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{item.ingredient_name}</Text>
                    <Text style={styles.itemMeta}>
                      {formatQuantity(item.quantity, item.unit, item.unit_allows_decimal)} {item.unit} | {item.category || 'No category'} | expires {formatDate(item.expiration_date)}
                    </Text>
                    {isLow ? <Pill text="Low stock" /> : null}
                  </View>
                  <View style={styles.actions}>
                    <PrimaryButton label="Edit" icon="pencil-outline" onPress={() => openEditItemModal(item)} disabled={!canEdit} tone="ghost" />
                    <PrimaryButton label="Delete" icon="delete-outline" onPress={() => setPendingDeleteItem(item)} disabled={!canEdit} tone="danger" />
                  </View>
                </View>
              );
            })}
            {!filteredItems.length ? <Text style={styles.empty}>No pantry items match the current filter.</Text> : null}
          </View>
        </Card>

        <Card>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Share pantry</Text>
              <Text style={styles.sectionSubtitle}>
                Signed in as {user?.username}. Role for this pantry: {selectedPantry?.role ?? 'none'}.
              </Text>
            </View>
            <View style={styles.actionStack}>
              <PrimaryButton label="Add by email" icon="email-plus-outline" onPress={openInviteModal} disabled={!selectedPantryId || !canEdit} />
              <PrimaryButton label="Add member" icon="account-plus-outline" onPress={openMemberModal} disabled={!selectedPantryId || !canEdit} tone="ghost" />
            </View>
          </View>
          {members.map((member) => (
            <View key={member.user_id} style={styles.itemRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{member.username}</Text>
                <Text style={styles.itemMeta}>{member.email}</Text>
              </View>
              <Pill text={member.role} />
            </View>
          ))}
          {invitations.map((invitation) => (
            <View key={invitation.id} style={styles.itemRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{invitation.invited_email}</Text>
                <Text style={styles.itemMeta}>Expires {formatDate(invitation.expires_at)}</Text>
              </View>
              <Pill text={invitation.status} />
            </View>
          ))}
          {!members.length && !invitations.length ? <Text style={styles.empty}>No members or invitations yet.</Text> : null}
        </Card>
      </ScrollView>

      <AppModal
        visible={activeModal === 'createPantry'}
        title="Create pantry"
        description="Start a separate pantry for a household, flat, or shared space."
        onClose={closeModal}
      >
        {formError ? <Text style={styles.formError}>{formError}</Text> : null}
        <TextField
          label="Pantry name"
          value={newPantryName}
          onChangeText={setNewPantryName}
          required
          errorText={!canCreatePantry && formError ? 'Pantry name is required.' : null}
        />
        <PrimaryButton label="Create pantry" icon="check" onPress={createPantry} disabled={!canCreatePantry} />
      </AppModal>

      <AppModal
        visible={activeModal === 'createItem' || activeModal === 'editItem'}
        title={activeModal === 'editItem' ? 'Edit stock item' : 'Create stock item'}
        description={activeModal === 'editItem' ? 'Update quantity, threshold, unit, or date for this item.' : 'Add one ingredient to the selected pantry.'}
        onClose={closeModal}
      >
        {formError ? <Text style={styles.formError}>{formError}</Text> : null}
        {activeModal === 'createItem' ? (
          <>
            <TextField
              label="Ingredient name"
              value={ingredientName}
              onChangeText={setIngredientName}
              required
              errorText={formError && !hasText(ingredientName) ? 'Ingredient name is required.' : null}
            />
            <DropdownField
              label="Category"
              value={ingredientCategory}
              placeholder="No category"
              options={ingredientCategoryOptions}
              onChange={setIngredientCategory}
              stackOrder={4}
            />
          </>
        ) : (
          <View style={styles.readOnlyBlock}>
            <Text style={styles.readOnlyLabel}>Ingredient</Text>
            <Text style={styles.readOnlyValue}>{ingredientName}</Text>
            <Text style={styles.readOnlyHint}>Ingredient identity stays fixed when editing an existing stock row.</Text>
          </View>
        )}
        <TextField
          label="Quantity"
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="numeric"
          required
          errorText={formError && !isPositiveNumberText(quantity) ? 'Enter a number greater than 0.' : null}
        />
        <UnitSelectField label="Unit" value={unit} onChange={setUnit} stackOrder={3} />
        <TextField
          label="Low-stock threshold"
          value={threshold}
          onChangeText={setThreshold}
          keyboardType="numeric"
          required
          errorText={formError && !isNonNegativeNumberText(threshold) ? 'Enter 0 or a larger number.' : null}
        />
        <TextField
          label="Expiration date"
          value={expirationDate}
          onChangeText={setExpirationDate}
          placeholder="YYYY-MM-DD"
          helperText="Optional. Use YYYY-MM-DD."
          errorText={formError && !isOptionalIsoDateText(expirationDate) ? 'Use YYYY-MM-DD or leave it empty.' : null}
        />
        <PrimaryButton
          label={activeModal === 'editItem' ? 'Save changes' : 'Create item'}
          icon={activeModal === 'editItem' ? 'content-save-outline' : 'plus'}
          onPress={saveItem}
          disabled={!canSaveItem}
        />
      </AppModal>

      <AppModal
        visible={activeModal === 'createInvite'}
        title="Add by email"
        description="Enter the email of a registered user to add them as a viewer."
        onClose={closeModal}
      >
        {formError ? <Text style={styles.formError}>{formError}</Text> : null}
        <TextField label="Email" value={invitedEmail} onChangeText={setInvitedEmail} autoCapitalize="none" keyboardType="email-address" required />
        <PrimaryButton label="Add by email" icon="email-plus-outline" onPress={createInvitation} disabled={!canCreateInvite} />
      </AppModal>

      <AppModal
        visible={activeModal === 'addMember'}
        title="Add member"
        description="Choose an existing user and add them as an editor."
        onClose={closeModal}
      >
        {formError ? <Text style={styles.formError}>{formError}</Text> : null}
        <DropdownField
          label="User"
          value={selectedUserId}
          placeholder="Choose a user"
          options={memberOptions}
          onChange={setSelectedUserId}
          stackOrder={2}
        />
        <Text style={styles.modalHint}>
          {users.length ? `${users.length} users available.` : 'No user list available.'}
        </Text>
        <PrimaryButton label="Add member" icon="account-plus-outline" onPress={addMember} disabled={!canAddMember} />
      </AppModal>

      <ConfirmDialog
        visible={Boolean(pendingDeleteItem)}
        title="Delete stock item?"
        message={`Delete "${pendingDeleteItem?.ingredient_name ?? 'this stock item'}" from ${selectedPantry?.name ?? 'this pantry'}?`}
        confirmLabel="Delete item"
        tone="danger"
        onConfirm={() => {
          if (pendingDeleteItem) {
            deleteItem(pendingDeleteItem.id);
          }
        }}
        onCancel={() => setPendingDeleteItem(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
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
  actionStack: {
    gap: spacing.sm,
    minWidth: 124,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.text,
  },
  sectionSubtitle: {
    marginTop: 4,
    color: colors.muted,
  },
  wrap: {
    gap: spacing.sm,
  },
  selector: {
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 16,
    padding: spacing.md,
    gap: spacing.xs,
  },
  selectorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  selectorInfo: {
    flex: 1,
    minWidth: 0,
  },
  selectorActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  selectorTitle: {
    fontWeight: '800',
    color: colors.text,
  },
  selectorTitleActive: {
    color: colors.text,
  },
  selectorMeta: {
    marginTop: 4,
    color: colors.muted,
  },
  selectorActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexShrink: 0,
  },
  list: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  itemRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  itemRowHighlighted: {
    borderRadius: 14,
    borderTopColor: colors.primary,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
  },
  itemTitle: {
    fontWeight: '800',
    color: colors.text,
  },
  itemMeta: {
    marginTop: 4,
    color: colors.muted,
  },
  actions: {
    width: 112,
    gap: 8,
  },
  empty: {
    color: colors.muted,
  },
  readOnlyBlock: {
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 16,
    padding: spacing.md,
    gap: spacing.xs,
  },
  readOnlyLabel: {
    color: colors.muted,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 12,
  },
  readOnlyValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '900',
  },
  readOnlyHint: {
    color: colors.muted,
  },
  modalHint: {
    color: colors.muted,
  },
  formError: {
    color: colors.danger,
    fontWeight: '800',
    lineHeight: 20,
  },
});
