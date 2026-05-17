import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';

import { Card } from '@/components/Card';
import { FeedbackBanner, type FeedbackTone } from '@/components/FeedbackBanner';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useAuth } from '@/context/AuthContext';
import { colors, radii, spacing } from '@/utils/theme';
import { getErrorMessage, hasText } from '@/utils/validation';

export default function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const { width } = useWindowDimensions();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);

  const canSubmit =
    mode === 'login'
      ? hasText(identifier) && hasText(password)
      : hasText(username) && hasText(email) && hasText(password);
  const isCompact = width < 520;

  async function handleSubmit() {
    if (!canSubmit) {
      setFeedback({ tone: 'warning', message: 'Complete the required fields before continuing.' });
      return;
    }
    try {
      setLoading(true);
      if (mode === 'login') {
        await signIn(identifier, password);
      } else {
        await signUp({ username, email, password, fullName });
      }
    } catch (error) {
      setFeedback({ tone: 'error', message: `Authentication failed: ${getErrorMessage(error, 'Unexpected error.')}` });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.kicker}>SmartPantry</Text>
        <Text style={[styles.title, isCompact && styles.titleCompact]}>Manage stock, recipes, alerts, sharing, and shopping.</Text>
        <Text style={styles.subtitle}>
          Sign in to continue.
        </Text>
      </View>

      <Card style={styles.card}>
        <FeedbackBanner
          tone={feedback?.tone}
          message={feedback?.message}
          onDismiss={feedback ? () => setFeedback(null) : undefined}
        />
        <View style={[styles.tabs, isCompact && styles.tabsCompact]}>
          <TouchableOpacity
            onPress={() => setMode('login')}
            style={[styles.tab, mode === 'login' && styles.tabActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'login' }}
          >
            <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>Sign in</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMode('register')}
            style={[styles.tab, mode === 'register' && styles.tabActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'register' }}
          >
            <Text style={[styles.tabText, mode === 'register' && styles.tabTextActive]}>Create account</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.form}>
          {mode === 'login' ? (
            <TextField label="Username or email" value={identifier} onChangeText={setIdentifier} autoCapitalize="none" required />
          ) : (
            <>
              <TextField label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" required />
              <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" required />
              <TextField label="Full name" value={fullName} onChangeText={setFullName} />
            </>
          )}
          <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry required />
          <PrimaryButton
            label={mode === 'login' ? 'Sign in' : 'Create account'}
            icon={mode === 'login' ? 'login' : 'account-plus-outline'}
            onPress={handleSubmit}
            loading={loading}
            disabled={!canSubmit}
          />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
  kicker: {
    color: colors.primary,
    fontWeight: '900',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: colors.text,
    lineHeight: 38,
  },
  titleCompact: {
    fontSize: 26,
    lineHeight: 32,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    marginTop: spacing.xl,
    gap: spacing.md,
  },
  tabs: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  tabsCompact: {
    flexDirection: 'column',
  },
  tab: {
    flex: 1,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingVertical: 10,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tabText: {
    color: colors.text,
    fontWeight: '800',
    textAlign: 'center',
  },
  tabTextActive: {
    color: '#0d1711',
  },
  form: {
    gap: spacing.md,
  },
});
