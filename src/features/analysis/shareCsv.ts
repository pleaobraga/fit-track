import { File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

import { reportError } from '@/errors/reportError';

const CSV_EXTENSION = '.csv';

/**
 * Deletes the exports an earlier run left in the cache: the person's training data must not pile
 * up there. A file that cannot be deleted is reported and does not stop the new export.
 */
function removeEarlierExports(): void {
  for (const entry of Paths.cache.list()) {
    if (!(entry instanceof File) || entry.extension.toLowerCase() !== CSV_EXTENSION) continue;
    try {
      entry.delete();
    } catch (error) {
      reportError(error, { screen: 'Evolução', action: 'exportar CSV' });
    }
  }
}

/**
 * Hands the CSV to Android's share panel, written in the app's cache first; the user picks where it
 * goes. Closing the panel without picking is not an error. Nothing is written when sharing is not
 * available, and the earlier exports are deleted before the new one is written, never right after
 * sharing (the app that received the file may still be reading it). The only module that knows
 * the two libraries.
 */
export async function shareCsv(fileName: string, content: string): Promise<void> {
  if (!(await isAvailableAsync())) throw new Error('Sharing is not available');
  removeEarlierExports();
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(content);
  await shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Exportar dados' });
}
