import { MAX_BACKUP_BYTES } from '../domain/backup.ts';

export function pickBackup(): Promise<Uint8Array | undefined> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.zip,application/zip';
    input.hidden = true;
    input.oncancel = () => { input.remove(); resolve(undefined); };
    input.onchange = async () => {
      const file = input.files?.[0];
      input.remove();
      try {
        if (!file) return resolve(undefined);
        if (file.size > MAX_BACKUP_BYTES) throw new Error('백업 파일이 너무 큽니다.');
        resolve(new Uint8Array(await file.arrayBuffer()));
      } catch (problem) {
        reject(problem);
      }
    };
    document.body.appendChild(input);
    input.click();
  });
}
