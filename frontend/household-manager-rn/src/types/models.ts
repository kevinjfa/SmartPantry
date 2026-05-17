export type PantryCategory =
  | 'Dry Goods'
  | 'Canned'
  | 'Pantry Staples'
  | 'Spices'
  | 'Baking'
  | 'Snacks'
  | 'Beverages'
  | 'Refrigerated';

export type PantryStatus = 'OK' | 'LOW' | 'OUT' | 'EXPIRING';

export type PantryItem = {
  id: string;
  name: string;
  category: PantryCategory;
  stock: number;
  unit?: string;
  status: PantryStatus;
  expiryLabel: string;
  icon: string; // MaterialCommunityIcons name
};

export type ShoppingItem = {
  id: string;
  name: string;
  quantityLabel: string;
  aisle: string;
  checked: boolean;
};

export type AlertItem = {
  id: string;
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'danger';
  actionLabel: string;
};

export type Recipe = {
  id: string;
  title: string;
  subtitle: string;
  timeLabel: string;
  servingsLabel: string;
  tags: string[];
  ingredients: string[];
  steps: string[];
};

export type Preference = {
  id: string;
  label: string;
  value: string;
};

export type PriceOption = {
  id: string;
  store: string;
  price: number;
  unitLabel: string;
  etaLabel: string;
  highlighted?: boolean;
};
