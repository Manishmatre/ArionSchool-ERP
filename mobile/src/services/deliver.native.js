import { File, Paths } from 'expo-file-system';
import { randomUUID } from 'expo-crypto';
import * as Sharing from 'expo-sharing';

export async function deliver(bytes, type, share) {
  if (!await Sharing.isAvailableAsync()) throw new Error('Sharing unavailable');
  const file = new File(Paths.cache, type + '-' + randomUUID() + '.png');
  try {
    file.create();
    await file.write(bytes);
    await Sharing.shareAsync(file.uri, {
      mimeType: 'image/png', UTI: 'public.png', dialogTitle: share ? 'Share a copy' : 'Save a copy',
    });
  } finally {
    if (file.exists) await file.delete();
  }
}
