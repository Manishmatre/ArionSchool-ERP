import React, { createContext, useContext, useEffect, useState } from 'react';
import io from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext();

export const useSocket = () => {
  return useContext(SocketContext);
};

const isSocketEnabled = () => {
  const flag = import.meta.env.VITE_ENABLE_SOCKET;
  return flag === undefined || flag === '' || String(flag).toLowerCase() === 'true';
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const { user } = useAuth();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!user?._id || user.workspaceDenied || !token || !isSocketEnabled()) {
      setSocket(null);
      return undefined;
    }

    const apiUrl = new URL(import.meta.env.VITE_API_URL || '/', window.location.origin);
    // Local builds use the same proxy as /api, even when preview runs on another port.
    const localApi = ['localhost', '127.0.0.1', '[::1]'].includes(apiUrl.hostname);
    const socketOrigin = import.meta.env.VITE_SOCKET_URL || (localApi ? window.location.origin : apiUrl.origin);
    const newSocket = io(socketOrigin, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 3000,
      timeout: 20000,
    });

    setSocket(newSocket);

    return () => {
      newSocket.removeAllListeners();
      newSocket.close();
    };
  }, [user]);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
};
