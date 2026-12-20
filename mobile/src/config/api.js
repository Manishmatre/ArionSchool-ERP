import { create } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { bindSession, createSession, hostOrigin } from '../services/schoolSession.mjs';
import vault from '../services/vault';

export const LIVE_API_HOST = hostOrigin(process.env.EXPO_PUBLIC_API_HOST || 'https://app.arionschool.com', __DEV__);
export const DEFAULT_API_HOST = LIVE_API_HOST;
const STORAGE_KEY_API_HOST = '@ses_api_host';
export const session = createSession({ vault, prefs: AsyncStorage, nonce: randomUUID });
const api = create({
  baseURL: LIVE_API_HOST + '/api', timeout: 20000, headers: { 'Content-Type': 'application/json' },
});
export const getBaseUrl = () => api.defaults.baseURL || LIVE_API_HOST + '/api';
export const getHostUrl = () => getBaseUrl().replace(/\/api$/, '');

export async function initApiUrl() {
  const saved = await AsyncStorage.getItem(STORAGE_KEY_API_HOST);
  if (saved) {
    try {
      api.defaults.baseURL = hostOrigin(saved, __DEV__) + '/api';
    } catch {
      await AsyncStorage.removeItem(STORAGE_KEY_API_HOST);
      await session.clear();
    }
  }
  return getBaseUrl();
}

export async function setCustomApiHost(hostUrl) {
  const host = hostOrigin(hostUrl, __DEV__);
  if (host !== getHostUrl()) {
    await session.clear();
    await AsyncStorage.setItem(STORAGE_KEY_API_HOST, host);
    api.defaults.baseURL = host + '/api';
  }
  return getBaseUrl();
}

const listeners = new Set();
export function onExpired(callback) {
  listeners.add(callback);
  return () => { listeners.delete(callback); };
}
bindSession(api, session, entry => listeners.forEach(callback => callback(entry)));
export default api;
