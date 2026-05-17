export type SessionPayload = {
  access_token: string;
  refresh_token: string;
  access_expires_at: string;
  refresh_expires_at: string;
  token_type: 'bearer';
};

export type User = {
  id: number;
  username: string;
  email: string;
  full_name?: string | null;
  avatar_url?: string | null;
  is_active: boolean;
  email_verified: boolean;
  created_at?: string;
  updated_at?: string;
};

export type AuthResponse = {
  user: User;
  session: SessionPayload;
  default_pantry_id?: number | null;
};

export type Pantry = {
  id: number;
  name: string;
  owner_id: number;
  role: 'owner' | 'editor' | 'viewer';
  created_at?: string;
  updated_at?: string;
  item_count?: number;
};

export type PantryMember = {
  pantry_id: number;
  user_id: number;
  role: 'owner' | 'editor' | 'viewer';
  username: string;
  email: string;
  full_name?: string | null;
  joined_at: string;
};

export type PantryInvitation = {
  id: number;
  pantry_id: number;
  invited_by: number;
  invited_email: string;
  invite_token: string;
  role: 'editor' | 'viewer';
  status: 'pending' | 'accepted' | 'declined' | 'expired';
  expires_at: string;
  created_at: string;
};

export type UnitOption = {
  id: number;
  name: string;
  name_normalized: string;
  allows_decimal: boolean;
  scope: 'default';
  created_at?: string;
};

export type IngredientCategory = {
  id: number;
  name: string;
  description?: string | null;
};

export type Ingredient = {
  id: number;
  name: string;
  name_normalized?: string;
  category?: string | null;
  unit_type?: 'weight' | 'volume' | 'unit' | 'other';
  default_unit?: string;
  default_unit_allows_decimal?: boolean;
  image_url?: string | null;
  created_at?: string;
};

export type PantryItem = {
  id: number;
  pantry_id: number;
  ingredient_id: number;
  ingredient_name: string;
  category?: string | null;
  quantity: number | string;
  unit: string;
  unit_allows_decimal?: boolean;
  low_stock_threshold?: number | string | null;
  expiration_date?: string | null;
  updated_at?: string;
};

export type RecipeIngredient = {
  id?: number;
  ingredient_id: number;
  ingredient_name?: string;
  quantity: number;
  unit: string;
  unit_allows_decimal?: boolean;
  is_optional: boolean;
  notes?: string | null;
};

export type DietaryRestriction = {
  id: number;
  name: string;
  description?: string | null;
};

export type Cuisine = {
  id: number;
  name: string;
  description?: string | null;
  flag_emoji?: string | null;
};

export type Recipe = {
  id: number;
  user_id: number;
  author_username?: string;
  title: string;
  description?: string | null;
  instructions: string;
  prep_time_minutes?: number | null;
  cook_time_minutes?: number | null;
  servings: number;
  cuisine_id?: number | null;
  cuisine_name?: string | null;
  image_url?: string | null;
  is_published: boolean;
  created_at?: string;
  updated_at?: string;
  ingredients?: RecipeIngredient[];
  dietary_restrictions?: DietaryRestriction[];
  coverage_ratio?: number;
  feasible?: boolean;
};

export type NotificationItem = {
  id: number;
  user_id: number;
  pantry_item_id?: number | null;
  pantry_id?: number | null;
  ingredient_name?: string | null;
  type: 'low_stock' | 'expiring_soon' | 'recipe_suggestion' | 'pantry_invite';
  message: string;
  is_read: boolean;
  created_at: string;
};

export type SupermarketPrice = {
  id: number;
  supermarket_id: number;
  chain_name: string;
  branch_name?: string | null;
  city?: string | null;
  ingredient_id: number;
  ingredient_name: string;
  product_name?: string | null;
  price: number;
  package_quantity: number;
  package_unit: string;
  package_unit_allows_decimal?: boolean;
  price_per_unit: number;
  product_url?: string | null;
  last_updated: string;
};

export type ShoppingPlan = {
  recipe: Recipe;
  missing_ingredients: Array<{
    ingredient_id: number;
    ingredient_name: string;
    required_quantity: number;
    unit: string;
    unit_allows_decimal?: boolean;
    pantry_quantity: number;
    missing_quantity: number;
  }>;
  ingredient_sources: Array<{
    supermarket_id: number;
    chain_name: string;
    branch_name?: string | null;
    city?: string | null;
    ingredient_id: number;
    ingredient_name: string;
    product_name?: string | null;
    price: number;
    package_quantity: number;
    package_unit: string;
    package_unit_allows_decimal?: boolean;
    price_per_unit: number;
    product_url?: string | null;
    estimated_cost: number;
    distance_km?: number | null;
  }>;
  supermarkets: Array<{
    supermarket_id: number;
    chain_name: string;
    branch_name?: string | null;
    city?: string | null;
    estimated_total_price: number;
    ingredients_available: number;
    distance_km?: number | null;
  }>;
};

export type ExportJob = {
  id: number;
  user_id?: number;
  pantry_id: number;
  format: 'csv' | 'json';
  file_url?: string | null;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  error_msg?: string | null;
  requested_at?: string;
  completed_at?: string | null;
  download_url?: string;
};
