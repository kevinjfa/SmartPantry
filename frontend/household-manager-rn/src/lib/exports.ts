import { Alert, Platform } from 'react-native';

import { apiRequest, downloadText } from '@/lib/api';
import type { ExportJob } from '@/types/api';

type DownloadableExportJob = Pick<ExportJob, 'id' | 'format' | 'download_url' | 'file_url'>;

function getExportFilename(job: Pick<ExportJob, 'id' | 'format'>) {
  return `pantry-export-${job.id}.${job.format}`;
}

function sleep(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function saveExportContent(content: string, job: Pick<ExportJob, 'id' | 'format'>) {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: job.format === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = getExportFilename(job);
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    window.setTimeout(() => {
      anchor.remove();
      URL.revokeObjectURL(url);
    }, 1000);
    return;
  }

  Alert.alert('Export ready', content.slice(0, 400));
}

export async function downloadExportFile(job: DownloadableExportJob, token: string) {
  const downloadUrl = job.download_url ?? job.file_url;
  if (!downloadUrl) {
    throw new Error('The export does not have a download URL.');
  }

  const content = await downloadText(downloadUrl, token);
  await saveExportContent(content, job);
}

export async function waitForExportJob(exportId: number, token: string, maxAttempts = 20, intervalMs = 750) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const job = await apiRequest<ExportJob>(`/stock-exports/${exportId}`, { token });
    if (job.status === 'completed') {
      return job;
    }
    if (job.status === 'failed') {
      throw new Error(job.error_msg || 'The export failed.');
    }
    await sleep(intervalMs);
  }

  throw new Error('The export took too long to finish. Try again in a moment.');
}
