import React, { useEffect, useMemo } from 'react';
import { io } from 'socket.io-client';
import { SocketContext, useAuth } from './contexts';

export const SocketProvider = ({ children }) => {
    const { user } = useAuth();
    const token = user?.token;
    const socket = useMemo(() => token ? io(
        import.meta.env.VITE_SOCKET_URL || 'https://fleetflow-uldj.onrender.com',
        { auth: { token }, autoConnect: false, forceNew: true },
    ) : null, [token]);

    useEffect(() => {
        if (!socket) return;
        socket.connect();
        return () => socket.disconnect();
    }, [socket]);

    return (
        <SocketContext.Provider value={socket}>
            {children}
        </SocketContext.Provider>
    );
};
