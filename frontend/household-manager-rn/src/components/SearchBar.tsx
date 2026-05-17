import React from 'react';
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { useColorScheme } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radii, spacing } from '@/utils/theme';

export function SearchBar({ value, onChangeText, placeholder }: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
}) {
  const scheme = useColorScheme();
  const bg = scheme === 'dark' ? 'rgba(255,255,255,0.05)' : '#fff';
  const borderColor = scheme === 'dark' ? 'rgba(255,255,255,0.12)' : colors.borderLight;
  const iconColor = scheme === 'dark' ? 'rgba(255,255,255,0.7)' : colors.muted;
  const textColor = scheme === 'dark' ? '#fff' : colors.text;

  return (
    <View style={[styles.wrap, { backgroundColor: bg, borderColor }]}>
      <MaterialCommunityIcons name="magnify" size={20} color={iconColor} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={iconColor}
        style={[styles.input, { color: textColor }]}
        accessibilityLabel={placeholder}
      />
      {value ? (
        <TouchableOpacity
          onPress={() => onChangeText('')}
          style={styles.clearButton}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <MaterialCommunityIcons name="close-circle" size={18} color={iconColor} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    height: 48,
  },
  input: {
    flex: 1,
    fontSize: 16,
  },
  clearButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
