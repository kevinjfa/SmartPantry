import { AlertItem, PantryItem, PriceOption, Preference, Recipe, ShoppingItem } from '@/types/models';

export const pantryItems: PantryItem[] = [
  {
    id: 'p1',
    name: 'Basmati Rice (5kg)',
    category: 'Dry Goods',
    stock: 2,
    status: 'OK',
    expiryLabel: 'Dec 2024',
    icon: 'rice',
  },
  {
    id: 'p2',
    name: 'Tomato Soup',
    category: 'Canned',
    stock: 1,
    status: 'LOW',
    expiryLabel: 'Oct 2025',
    icon: 'soup',
  },
  {
    id: 'p3',
    name: 'Extra Virgin Olive Oil',
    category: 'Pantry Staples',
    stock: 3,
    status: 'OK',
    expiryLabel: 'Mar 2026',
    icon: 'oil',
  },
  {
    id: 'p4',
    name: 'Oat Milk',
    category: 'Beverages',
    stock: 0,
    status: 'OUT',
    expiryLabel: '—',
    icon: 'cup-water',
  },
  {
    id: 'p5',
    name: 'Ground Cumin',
    category: 'Spices',
    stock: 1,
    status: 'EXPIRING',
    expiryLabel: 'Feb 2026',
    icon: 'shaker-outline',
  },
];

export const shoppingList: ShoppingItem[] = [
  { id: 's1', name: 'Oat Milk', quantityLabel: '2 cartons', aisle: 'Dairy alternatives', checked: false },
  { id: 's2', name: 'Spinach', quantityLabel: '1 bag', aisle: 'Produce', checked: false },
  { id: 's3', name: 'Chickpeas', quantityLabel: '4 cans', aisle: 'Canned', checked: true },
  { id: 's4', name: 'Basmati Rice', quantityLabel: '1 bag', aisle: 'Dry goods', checked: false },
];

export const alerts: AlertItem[] = [
  {
    id: 'a1',
    title: 'Oat Milk is out',
    description: 'Add it to your shopping list to avoid running out this week.',
    severity: 'danger',
    actionLabel: 'Add to list',
  },
  {
    id: 'a2',
    title: 'Tomato Soup is low',
    description: 'Only 1 left. Consider restocking before the next grocery run.',
    severity: 'warning',
    actionLabel: 'Restock',
  },
  {
    id: 'a3',
    title: 'Cumin expires soon',
    description: 'Use it in upcoming recipes or replace it before it loses flavor.',
    severity: 'info',
    actionLabel: 'See recipes',
  },
];

export const preferences: Preference[] = [
  { id: 'pref1', label: 'Household', value: '2 adults' },
  { id: 'pref2', label: 'Diet', value: 'Vegetarian' },
  { id: 'pref3', label: 'Allergies', value: 'None' },
  { id: 'pref4', label: 'Budget', value: 'Moderate' },
  { id: 'pref5', label: 'Preferred stores', value: 'Local market, SuperMart' },
];

export const recipes: Recipe[] = [
  {
    id: 'r1',
    title: 'Spinach Curry',
    subtitle: 'Uses pantry staples + fresh greens',
    timeLabel: '30 min',
    servingsLabel: 'Serves 2',
    tags: ['Vegetarian', 'Quick'],
    ingredients: [
      '2 cups spinach',
      '1 can chickpeas',
      '1 tbsp olive oil',
      '1 tsp cumin',
      '1 cup tomato puree',
      'Salt, pepper',
    ],
    steps: [
      'Warm oil in a pan and toast cumin for 30 seconds.',
      'Add tomato puree and simmer 5 minutes.',
      'Stir in chickpeas and spinach; cook until wilted.',
      'Season to taste and serve with rice.',
    ],
  },
  {
    id: 'r2',
    title: 'Pantry Tomato Soup Upgrade',
    subtitle: 'Make canned soup feel homemade',
    timeLabel: '15 min',
    servingsLabel: 'Serves 2',
    tags: ['Quick'],
    ingredients: ['1 can tomato soup', '1 tbsp olive oil', 'Spices', 'Optional: bread'],
    steps: ['Heat soup gently.', 'Add oil + spices.', 'Simmer 3–5 minutes.', 'Serve warm.'],
  },
];

export const almondMilkOptions: PriceOption[] = [
  { id: 'pm1', store: 'SuperMart', price: 2.49, unitLabel: '1L', etaLabel: 'Pickup today', highlighted: true },
  { id: 'pm2', store: 'Local Market', price: 2.79, unitLabel: '1L', etaLabel: 'Pickup today' },
  { id: 'pm3', store: 'BulkBuy', price: 2.19, unitLabel: '1L (case)', etaLabel: 'Delivery 2–3 days' },
];
