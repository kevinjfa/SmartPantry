import React, { useCallback, useState } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Card } from '@/components/Card';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FeedbackBanner, type FeedbackTone } from '@/components/FeedbackBanner';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Screen } from '@/components/Screen';
import { TopBar } from '@/components/TopBar';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { downloadExportFile } from '@/lib/exports';
import type { ExportJob, NotificationItem } from '@/types/api';
import { formatDate } from '@/utils/format';
import { colors, radii, spacing } from '@/utils/theme';
import { getErrorMessage } from '@/utils/validation';

export default function AccountScreen() {
  const { user, token, signOut, refreshMe } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [exports, setExports] = useState<ExportJob[]>([]);
  const [downloadingExportId, setDownloadingExportId] = useState<number | null>(null);
  const [pendingSignOut, setPendingSignOut] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);

  async function load(showSuccess = false) {
    if (!token) {
      return;
    }
    try {
      await refreshMe();
      const [notificationRows, exportRows] = await Promise.all([
        apiRequest<NotificationItem[]>('/notifications', { token }),
        apiRequest<ExportJob[]>('/stock-exports', { token }),
      ]);
      setNotifications(notificationRows);
      setExports(exportRows);
      if (showSuccess) {
        setFeedback({ tone: 'success', message: 'Account data refreshed.' });
      }
    } catch (error) {
      setFeedback({ tone: 'error', message: `Account could not load: ${getErrorMessage(error, 'Could not load account data.')}` });
    }
  }

  useFocusEffect(useCallback(() => {
    load();
  }, [token]));

  async function markAsRead(notificationId: number) {
    if (!token) {
      return;
    }
    try {
      await apiRequest(`/notifications/${notificationId}/read`, {
        method: 'POST',
        token,
      });
      await load();
      setFeedback({ tone: 'success', message: 'Notification marked as read.' });
    } catch (error) {
      setFeedback({ tone: 'error', message: `Notification update failed: ${getErrorMessage(error, 'Could not mark as read.')}` });
    }
  }

  async function downloadExport(job: ExportJob) {
    const downloadUrl = job.download_url ?? job.file_url;
    if (!token || !downloadUrl || downloadingExportId === job.id) {
      return;
    }

    setDownloadingExportId(job.id);
    try {
      await downloadExportFile(job, token);
      setFeedback({ tone: 'success', message: `Export ${job.id} downloaded.` });
    } catch (error) {
      setFeedback({ tone: 'error', message: `Download failed: ${getErrorMessage(error, 'Could not download export.')}` });
    } finally {
      setDownloadingExportId(null);
    }
  }

  function formatNotificationLabel(notification: NotificationItem) {
    if (notification.type === 'expiring_soon' && notification.message.toLowerCase().includes('expired')) {
      return 'Expired';
    }
    const label = notification.type.replace('_', ' ');
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  return (
    <Screen>
      <TopBar title="Account" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <FeedbackBanner
          tone={feedback?.tone}
          message={feedback?.message}
          onDismiss={feedback ? () => setFeedback(null) : undefined}
        />
        <Card>
          <Text style={styles.sectionTitle}>Session</Text>
          <Text style={styles.rowTitle}>{user?.full_name || user?.username}</Text>
          <Text style={styles.rowMeta}>{user?.email}</Text>
          <Text style={styles.rowMeta}>Email verified: {user?.email_verified ? 'Yes' : 'No'}</Text>
          <View style={styles.actionRow}>
            <PrimaryButton label="Sign out" icon="logout" onPress={() => setPendingSignOut(true)} tone="danger" />
          </View>
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>Notifications</Text>
          {notifications.map((notification) => (
            <View key={notification.id} style={styles.row}>
              <Text style={styles.rowTitle}>{formatNotificationLabel(notification)}</Text>
              <Text style={styles.rowMeta}>{notification.message}</Text>
              <Text style={styles.rowMeta}>{formatDate(notification.created_at)}</Text>
              {!notification.is_read ? <PrimaryButton label="Mark as read" icon="check" onPress={() => markAsRead(notification.id)} /> : null}
            </View>
          ))}
          {!notifications.length ? <Text style={styles.rowMeta}>No notifications available.</Text> : null}
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>Export history</Text>
          {exports.map((job) => (
            <View key={job.id} style={styles.exportRow}>
              <View style={styles.exportContent}>
                <Text style={styles.rowTitle}>
                  Pantry #{job.pantry_id} | {job.format.toUpperCase()}
                </Text>
                <Text style={styles.rowMeta}>
                  {job.status} | requested {formatDate(job.requested_at)}
                </Text>
              </View>
              {job.status === 'completed' && (job.download_url || job.file_url) ? (
                <TouchableOpacity
                  onPress={() => downloadExport(job)}
                  style={[
                    styles.downloadButton,
                    downloadingExportId === job.id ? styles.downloadButtonDisabled : null,
                  ]}
                  activeOpacity={0.85}
                  disabled={downloadingExportId === job.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Download export ${job.id}`}
                >
                  {downloadingExportId === job.id ? (
                    <ActivityIndicator size="small" color={colors.text} />
                  ) : (
                    <MaterialCommunityIcons name="download" size={18} color={colors.text} />
                  )}
                </TouchableOpacity>
              ) : null}
            </View>
          ))}
          {!exports.length ? <Text style={styles.rowMeta}>No export jobs yet.</Text> : null}
        </Card>
      </ScrollView>
      <ConfirmDialog
        visible={pendingSignOut}
        title="Sign out?"
        message="Your local session will be cleared on this device."
        confirmLabel="Sign out"
        tone="danger"
        onConfirm={() => {
          setPendingSignOut(false);
          signOut();
        }}
        onCancel={() => setPendingSignOut(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  row: {
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  exportRow: {
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  exportContent: {
    flex: 1,
  },
  rowTitle: {
    fontWeight: '900',
    color: colors.text,
  },
  rowMeta: {
    marginTop: 4,
    color: colors.muted,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  downloadButton: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    flexShrink: 0,
  },
  downloadButtonDisabled: {
    opacity: 0.7,
  },
});
