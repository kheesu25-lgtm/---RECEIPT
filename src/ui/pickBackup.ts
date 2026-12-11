import { File } from 'expo-file-system';

import { MAX_BACKUP_BYTES } from '../domain/backup.ts';

export async function pickBackup(): Promise<Uint8Array | undefined> {
  const { getDocumentAsync } = await import('expo-document-picker');
  const result = await getDocumentAsync({ type: ['application/zip', 'application/octet-stream', 'application/x-zip-compressed'], copyToCacheDirectory: true });
  if (result.canceled) return;
  const file = new File(result.assets[0].uri);
  try {
    if (file.size > MAX_BACKUP_BYTES) throw new Error('백업 파일이 너무 큽니다.');
    return await file.bytes();
  } finally {
    if (file.exists) file.delete();
  }
}
