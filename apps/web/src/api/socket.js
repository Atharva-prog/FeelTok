import { io } from 'socket.io-client';
import { useAuthStore } from '../store/authStore.js';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

let socketInstance = null;

export function getSocket() {
  return socketInstance;
}

export function connectSocket() {
  const token = useAuthStore.getState().accessToken;
  if (!token) return null;

  if (socketInstance) {
    socketInstance.auth = { token };
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  socketInstance = io(SOCKET_URL, {
    auth: { token },
    autoConnect: true,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000
  });

  // Always send the latest in-memory access token on reconnect
  socketInstance.io.on('reconnect_attempt', () => {
    const latestToken = useAuthStore.getState().accessToken;
    if (socketInstance) {
      socketInstance.auth = { token: latestToken };
    }
  });

  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
