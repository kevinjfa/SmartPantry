import React from 'react';
import { StatusBar, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, layout, spacing } from '@/utils/theme';

export function Screen({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme();
  const { width } = useWindowDimensions();
  const bg = scheme === 'dark' ? colors.bgDark : colors.bgLight;
  const horizontalPadding = width < 520 ? spacing.md : layout.screenGutter;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safe, { backgroundColor: bg }]}>
      <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} />
      <View style={[styles.shell, { backgroundColor: bg, paddingHorizontal: horizontalPadding }]}>
        <View style={styles.body}>{children}</View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  shell: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    overflow: 'hidden',
  },
  body: {
    flex: 1,
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    paddingBottom: spacing.sm,
  },
});
