import { Alert } from 'react-native';
import api, { getBaseUrl } from '../config/api';
import { deliver } from './deliver';

export function filePath(type, doc, mode) {
  const id = doc?._id || doc?.id;
  if (!id || !/^[a-f\d]{24}$/i.test(id)) return '';
  return '/' + type + '/' + mode + '/' + id;
}

export function previewUrl(type, doc) {
  const path = filePath(type, doc, 'preview');
  return path ? getBaseUrl() + path : '';
}

export async function openFile(path, share = false) {
  try {
    if (!path) throw new Error('Missing file');
    const { data, headers } = await api.get(path, { responseType: 'arraybuffer' });
    if (!String(headers['content-type']).startsWith('image/png') || !data?.byteLength) throw new Error('Missing image');
    await deliver(new Uint8Array(data), path.split('/')[1], share);
  } catch (error) {
    if (error.name !== 'AbortError') {
      Alert.alert('Document unavailable', 'Check your connection and access, or contact your school for a copy.');
    }
  }
}
