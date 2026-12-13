import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

const REFRESH_KEY = 'feeltok_refresh_token';

export const useMobileAuthStore = create((set) => ({
  user: null,
  accessToken: null,
  bootstrapped: false,

  setAccessToken: (accessToken) => set({ accessToken }),

  setSession: async ({ user, accessToken, refreshToken }) => {
    if (refreshToken) {
      await SecureStore.setItemAsync(REFRESH_KEY, refreshToken);
    }
    set({ user, accessToken, bootstrapped: true });
  },

  getStoredRefreshToken: () => SecureStore.getItemAsync(REFRESH_KEY),

  setUser: (user) => set({ user }),

  clearSession: async () => {
    await SecureStore.deleteItemAsync(REFRESH_KEY);
    set({ user: null, accessToken: null, bootstrapped: true });
  },

  setBootstrapped: (bootstrapped) => set({ bootstrapped })
}));
