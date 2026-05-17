import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme, NavigatorScreenParams } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Platform, useColorScheme } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useAuth } from '@/context/AuthContext';
import AuthScreen from '@/screens/AuthScreen';
import DashboardScreen from '@/screens/DashboardScreen';
import PantryScreen from '@/screens/PantryScreen';
import RecipesScreen from '@/screens/RecipesScreen';
import RecipeDetailsScreen from '@/screens/RecipeDetails';
import MarketsScreen from '@/screens/MarketsScreen';
import AccountScreen from '@/screens/AccountScreen';
import { colors } from '@/utils/theme';

export type RootStackParamList = {
  Auth: undefined;
  AppTabs: NavigatorScreenParams<AppTabParamList> | undefined;
  RecipeDetails: { recipeId: number; pantryId?: number };
};

export type AppTabParamList = {
  Overview: undefined;
  Pantry: { pantryId?: number; pantryItemId?: number; ingredientName?: string; highlightToken?: number } | undefined;
  Recipes: undefined;
  Markets: undefined;
  Account: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<AppTabParamList>();

function AppTabs() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  return (
    <Tab.Navigator
      sceneContainerStyle={{ backgroundColor: isDark ? colors.bgDark : colors.bgLight }}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: isDark ? '#101a14' : '#ffffff',
          borderTopColor: isDark ? 'rgba(255,255,255,0.10)' : colors.borderLight,
          borderTopWidth: 1,
          height: 66,
          paddingTop: 8,
          paddingBottom: 8,
          paddingHorizontal: 10,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: isDark ? 'rgba(255,255,255,0.62)' : colors.muted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginBottom: Platform.OS === 'ios' ? 0 : 2,
        },
        tabBarIcon: ({ color, size }) => {
          const icon =
            route.name === 'Overview'
              ? 'view-dashboard'
              : route.name === 'Pantry'
              ? 'fridge-outline'
              : route.name === 'Recipes'
              ? 'chef-hat'
              : route.name === 'Markets'
              ? 'storefront-outline'
              : 'account-circle-outline';
          return <MaterialCommunityIcons name={icon as never} color={color} size={size} />;
        },
      })}
    >
      <Tab.Screen name="Overview" component={DashboardScreen} />
      <Tab.Screen name="Pantry" component={PantryScreen} />
      <Tab.Screen name="Recipes" component={RecipesScreen} />
      <Tab.Screen name="Markets" component={MarketsScreen} />
      <Tab.Screen name="Account" component={AccountScreen} />
    </Tab.Navigator>
  );
}

export default function AppNavigation() {
  const { ready, token } = useAuth();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const navTheme = isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          primary: colors.primary,
          background: colors.bgDark,
          card: '#101a14',
          border: 'rgba(255,255,255,0.10)',
          text: '#eef7f1',
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          primary: colors.primary,
          background: colors.bgLight,
          card: '#ffffff',
          border: colors.borderLight,
          text: colors.text,
        },
      };

  if (!ready) {
    return null;
  }

  return (
    <NavigationContainer theme={navTheme}>
      {token ? (
        <Stack.Navigator
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: isDark ? colors.bgDark : colors.bgLight },
          }}
        >
          <Stack.Screen name="AppTabs" component={AppTabs} />
          <Stack.Screen name="RecipeDetails" component={RecipeDetailsScreen} />
        </Stack.Navigator>
      ) : (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Auth" component={AuthScreen} />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}
