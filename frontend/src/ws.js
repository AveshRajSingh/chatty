import { io } from 'socket.io-client';

let socket = null;

export const connectSocket = (url) => {
  if (socket) {
    socket.disconnect();
  }
  socket = io(url, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  });
  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

// Legacy export for compatibility
export const connectWS = connectSocket;