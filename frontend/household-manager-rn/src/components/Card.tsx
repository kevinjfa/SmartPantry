import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useColorScheme } from 'react-native';
import { colors, radii, spacing } from '@/utils/theme';

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const scheme = useColorScheme();
  const bg = scheme === 'dark' ? colors.cardDark : colors.cardLight;
  const border = scheme === 'dark' ? 'rgba(255,255,255,0.12)' : colors.borderLight;
  return (
    <View style={[styles.card, { backgroundColor: bg, borderColor: border }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
});
