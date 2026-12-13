import { create } from 'zustand';

// Section 7.2: Access token held ONLY in memory (never localStorage) on web
export const useAuthStore = create((set) => ({
  user: null,
  accessToken: null,
  bootstrapped: false,

  setAccessToken: (accessToken) => set({ accessToken }),
  setAuth: ({ user, accessToken }) =>
    set({
      user,
      accessToken,
      bootstrapped: true
    }),
  setUser: (user) => set({ user }),
  clearAuth: () =>
    set({
      user: null,
      accessToken: null,
      bootstrapped: true
    }),
  setBootstrapped: (bootstrapped) => set({ bootstrapped })
}));
