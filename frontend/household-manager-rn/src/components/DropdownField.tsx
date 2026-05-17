import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, useColorScheme, View, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors, radii, spacing } from '@/utils/theme';

export type DropdownOption = {
  key: string;
  label: string;
  value: string;
  description?: string;
};

type Props = {
  label: string;
  value: string;
  placeholder?: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  stackOrder?: number;
};

export function DropdownField({ label, value, placeholder = 'Select an option', options, onChange, disabled, stackOrder = 1 }: Props) {
  const scheme = useColorScheme();
  const [open, setOpen] = useState(false);

  const triggerBackgroundColor = scheme === 'dark' ? colors.cardDark : colors.cardLight;
  const dropdownBackgroundColor = scheme === 'dark' ? '#203228' : '#f8fcfa';
  const borderColor = scheme === 'dark' ? 'rgba(255,255,255,0.12)' : colors.borderLight;
  const textColor = scheme === 'dark' ? '#eef7f1' : colors.text;
  const mutedColor = scheme === 'dark' ? 'rgba(255,255,255,0.55)' : colors.muted;
  const dropdownMaxHeight = options.length > 2 ? 176 : undefined;
  const selectedOption = options.find((option) => option.value === value);
  const triggerLabel = selectedOption?.label ?? value;
  const wrapStyle: ViewStyle = {
    zIndex: stackOrder * 10,
    elevation: stackOrder * 10,
  };
  const dropdownStyle: ViewStyle = {
    zIndex: stackOrder * 10 + 5,
    elevation: stackOrder * 10 + 5,
  };

  return (
    <View style={[styles.wrap, wrapStyle]}>
      <Text style={[styles.label, { color: textColor }]}>{label}</Text>
      <Pressable
        disabled={disabled}
        onPress={() => setOpen((current) => !current)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={disabled ? 'This option is unavailable.' : 'Opens a list of choices.'}
        accessibilityState={{ disabled: Boolean(disabled), expanded: open }}
        style={[
          styles.trigger,
          {
            backgroundColor: triggerBackgroundColor,
            borderColor,
            opacity: disabled ? 0.6 : 1,
          },
        ]}
      >
        <Text style={[styles.triggerText, { color: value ? textColor : mutedColor }]}>{triggerLabel || placeholder}</Text>
        <MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={textColor} />
      </Pressable>

      {open ? (
        <View style={[styles.dropdown, dropdownStyle, { backgroundColor: dropdownBackgroundColor, borderColor }]}>
          <ScrollView
            nestedScrollEnabled
            showsVerticalScrollIndicator={options.length > 2}
            keyboardShouldPersistTaps="always"
            style={dropdownMaxHeight ? { maxHeight: dropdownMaxHeight } : undefined}
          >
            {options.map((option) => (
              <TouchableOpacity
                key={option.key}
                style={[styles.option, value === option.value ? styles.optionActive : null]}
                onPress={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{ selected: value === option.value }}
              >
                <View style={styles.optionTextWrap}>
                  <Text style={[styles.optionTitle, { color: textColor }]}>{option.label}</Text>
                  {option.description ? <Text style={[styles.optionMeta, { color: mutedColor }]}>{option.description}</Text> : null}
                </View>
                {value === option.value ? <MaterialCommunityIcons name="check" size={18} color={colors.primary} /> : null}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
    position: 'relative',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
  trigger: {
    minHeight: 46,
    borderRadius: radii.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  triggerText: {
    flex: 1,
    fontSize: 15,
  },
  dropdown: {
    position: 'absolute',
    top: 74,
    left: 0,
    right: 0,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.sm,
    gap: spacing.xs,
    shadowColor: '#000000',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    overflow: 'hidden',
  },
  option: {
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  optionActive: {
    backgroundColor: colors.primarySoft,
  },
  optionTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  optionMeta: {
    marginTop: 2,
    fontSize: 12,
  },
});
