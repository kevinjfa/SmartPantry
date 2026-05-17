import React from 'react';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useColorScheme } from 'react-native';
import { colors, radii, spacing } from '@/utils/theme';

export function TopBar({ title, rightActionLabel, onRightAction, rightActionIcon = 'refresh' }: {
  title: string;
  rightActionLabel?: string;
  onRightAction?: () => void;
  rightActionIcon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
}) {
  const navigation = useNavigation();
  const scheme = useColorScheme();
  const textColor = scheme === 'dark' ? '#fff' : colors.text;
  const muted = scheme === 'dark' ? 'rgba(255,255,255,0.65)' : colors.muted;
  const surface = scheme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.7)';
  const border = scheme === 'dark' ? 'rgba(255,255,255,0.10)' : colors.borderLight;
  const canGoBack = navigation.canGoBack();
  const showAutoBack = canGoBack && !rightActionLabel && !onRightAction;
  const showAvatar = !canGoBack;

  return (
    <View style={[styles.shell, { backgroundColor: surface, borderColor: border }]}>
      <View style={styles.row}>
        <View style={styles.left}>
          <View style={styles.leadingSlot}>
            {showAutoBack ? (
              <TouchableOpacity
                onPress={() => navigation.goBack()}
                style={[styles.iconBtn, { borderColor: border }]}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Go back"
              >
                <MaterialCommunityIcons name="chevron-left" size={20} color={textColor} />
              </TouchableOpacity>
            ) : (
              <View style={styles.logo}>
                <View style={[styles.diamond, { backgroundColor: colors.primary }]} />
              </View>
            )}
          </View>
          <View style={styles.titleWrap}>
            <Text numberOfLines={1} style={[styles.title, { color: textColor }]}>
              {title}
            </Text>
            <Text numberOfLines={1} style={[styles.subtitle, { color: muted }]}>
              {canGoBack ? 'Previous screen' : 'SmartPantry'}
            </Text>
          </View>
        </View>

        <View style={styles.right}>
          {rightActionLabel ? (
            <TouchableOpacity
              style={styles.action}
              onPress={onRightAction}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={rightActionLabel}
            >
              <MaterialCommunityIcons name={rightActionIcon} size={16} color="#ffffff" />
              <Text style={styles.actionText}>{rightActionLabel}</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.rightPlaceholder} />
          )}
          {showAvatar ? (
            <Image
              source={require('@/assets/avatar.png')}
              style={[styles.avatar, { borderColor: colors.primary }]}
            />
          ) : (
            <View style={styles.avatarPlaceholder} />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    borderWidth: 1,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.sm,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  row: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  left: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minWidth: 0 },
  leadingSlot: { width: 36, alignItems: 'center', justifyContent: 'center' },
  titleWrap: { flex: 1, minWidth: 0 },
  logo: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  diamond: { width: 18, height: 18, transform: [{ rotate: '45deg' }], borderRadius: 4 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '800' },
  subtitle: { marginTop: 2, fontSize: 12, fontWeight: '600' },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    minWidth: 86,
  },
  rightPlaceholder: { width: 1, height: 1 },
  action: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    justifyContent: 'center',
  },
  actionText: { color: '#ffffff', fontWeight: '800', fontSize: 12 },
  avatar: { width: 36, height: 36, borderRadius: radii.full, borderWidth: 2 },
  avatarPlaceholder: { width: 36, height: 36 },
});
