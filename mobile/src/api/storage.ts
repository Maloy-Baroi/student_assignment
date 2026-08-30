import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY = 'sa_access_token';
const REFRESH_KEY = 'sa_refresh_token';

/** Tokens live in the device keychain, never in plain AsyncStorage. */
export const tokenStore = {
  async save(access: string, refresh: string): Promise<void> {
    await SecureStore.setItemAsync(ACCESS_KEY, access);
    await SecureStore.setItemAsync(REFRESH_KEY, refresh);
  },
  async saveAccess(access: string): Promise<void> {
    await SecureStore.setItemAsync(ACCESS_KEY, access);
  },
  getAccess: () => SecureStore.getItemAsync(ACCESS_KEY),
  getRefresh: () => SecureStore.getItemAsync(REFRESH_KEY),
  async clear(): Promise<void> {
    await SecureStore.deleteItemAsync(ACCESS_KEY);
    await SecureStore.deleteItemAsync(REFRESH_KEY);
  },
};
