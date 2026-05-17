import React from 'react';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';

import { AppModal } from '@/components/AppModal';
import { PrimaryButton } from '@/components/PrimaryButton';
import { colors, spacing } from '@/utils/theme';

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  loading,
  onConfirm,
  onCancel,
}: Props) {
  const scheme = useColorScheme();
  const textColor = scheme === 'dark' ? '#eef7f1' : colors.text;
  const mutedColor = scheme === 'dark' ? 'rgba(255,255,255,0.65)' : colors.muted;

  return (
    <AppModal visible={visible} title={title} onClose={onCancel}>
      <Text style={[styles.message, { color: textColor }]}>{message}</Text>
      <Text style={[styles.hint, { color: mutedColor }]}>This checkpoint keeps the current screen unchanged until you confirm.</Text>
      <View style={styles.actions}>
        <PrimaryButton
          label={confirmLabel}
          icon={tone === 'danger' ? 'delete-outline' : 'check'}
          onPress={onConfirm}
          tone={tone === 'danger' ? 'danger' : 'primary'}
          loading={loading}
        />
        <PrimaryButton label={cancelLabel} icon="close" onPress={onCancel} tone="ghost" disabled={loading} />
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  message: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '700',
  },
  hint: {
    fontSize: 13,
    lineHeight: 19,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
