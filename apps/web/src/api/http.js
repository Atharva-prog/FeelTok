import { createFeelTokApi, createHttpClient } from '@feeltok/shared/apiClient';
import { useAuthStore } from '../store/authStore.js';

const API_URL = import.meta.env.VITE_API_URL || '';

export const http = createHttpClient({
  baseURL: API_URL,
  withCredentials: true,
  getAccessToken: () => useAuthStore.getState().accessToken,
  setAccessToken: (token) => useAuthStore.getState().setAccessToken(token),
  onRefreshTokens: ({ accessToken, user }) => {
    if (user) {
      useAuthStore.getState().setAuth({ user, accessToken });
    }
  },
  onAuthFailure: () => {
    useAuthStore.getState().clearAuth();
  }
});

export const api = createFeelTokApi(http);
