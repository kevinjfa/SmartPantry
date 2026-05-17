import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';

import { colors, layout, radii, spacing } from '@/utils/theme';

type Props = {
  visible: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
};

export function AppModal({ visible, title, description, onClose, children }: Props) {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const sheetBackground = isDark ? colors.cardDark : colors.cardLight;
  const borderColor = isDark ? 'rgba(255,255,255,0.12)' : colors.borderLight;
  const titleColor = isDark ? '#eef7f1' : colors.text;
  const mutedColor = isDark ? 'rgba(255,255,255,0.62)' : colors.muted;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.sheetWrap}>
          <View style={[styles.sheet, { backgroundColor: sheetBackground, borderColor }]}>
            <View style={[styles.header, { borderBottomColor: borderColor }]}>
              <View style={styles.titleWrap}>
                <Text style={[styles.title, { color: titleColor }]}>{title}</Text>
                {description ? <Text style={[styles.description, { color: mutedColor }]}>{description}</Text> : null}
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeButton, { borderColor }]}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Close dialog"
              >
                <MaterialCommunityIcons name="close" size={20} color={titleColor} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(4, 11, 7, 0.7)',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sheetWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: layout.modalGutter,
    paddingVertical: spacing.md,
  },
  sheet: {
    width: '100%',
    maxWidth: layout.modalMaxWidth,
    maxHeight: '88%',
    borderRadius: radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
  },
  description: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    gap: spacing.sm,
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
});
