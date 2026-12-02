import { File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

/**
 * Writes the CSV in the app's cache (over a file of the same name) and hands it to Android's share
 * panel; the user picks where it goes. Closing the panel without picking is not an error. The only
 * module that knows the two libraries.
 */
export async function shareCsv(fileName: string, content: string): Promise<void> {
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(content);
  if (!(await isAvailableAsync())) throw new Error('Sharing is not available');
  await shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Exportar dados' });
}
