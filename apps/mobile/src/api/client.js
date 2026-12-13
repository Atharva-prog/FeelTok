import { io } from 'socket.io-client';
import { createFeelTokApi, createHttpClient } from '@feeltok/shared/apiClient';
import { useMobileAuthStore } from '../store/authStore.js';

// Set EXPO_PUBLIC_API_URL in .env for physical device testing (e.g. http://192.168.1.10:4000)
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000';

export const mobileHttp = createHttpClient({
  baseURL: API_BASE_URL,
  withCredentials: false,
  getAccessToken: () => useMobileAuthStore.getState().accessToken,
  setAccessToken: (token) => useMobileAuthStore.getState().setAccessToken(token),
  getRefreshPayload: async () => {
    const refreshToken = await useMobileAuthStore.getState().getStoredRefreshToken();
    return refreshToken ? { refreshToken } : {};
  },
  onRefreshTokens: ({ accessToken, refreshToken, user }) => {
    useMobileAuthStore.getState().setSession({ user, accessToken, refreshToken });
  },
  onAuthFailure: () => {
    useMobileAuthStore.getState().clearSession();
  }
});

export const mobileApi = createFeelTokApi(mobileHttp);

let mobileSocket = null;

export function connectMobileSocket() {
  const token = useMobileAuthStore.getState().accessToken;
  if (!token) return null;

  if (mobileSocket) {
    mobileSocket.auth = { token };
    if (!mobileSocket.connected) mobileSocket.connect();
    return mobileSocket;
  }

  mobileSocket = io(API_BASE_URL, {
    auth: { token },
    autoConnect: true,
    reconnection: true
  });
  return mobileSocket;
}

export function disconnectMobileSocket() {
  if (mobileSocket) {
    mobileSocket.disconnect();
    mobileSocket = null;
  }
}
