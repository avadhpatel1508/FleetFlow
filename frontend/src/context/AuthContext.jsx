import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import api, { getStoredUser } from '../services/api';
import { AuthContext } from './contexts';

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(getStoredUser);
    const queryClient = useQueryClient();

    const saveSession = (data) => {
        queryClient.clear();
        localStorage.setItem('userInfo', JSON.stringify(data));
        setUser(data);
    };

    const login = async (email, password) => {
        try {
            const { data } = await api.post('/auth/login', { email, password });
            saveSession(data);
            return data;
        } catch (error) {
            throw new Error(error.response?.data?.message || 'Login failed');
        }
    };

    const logout = () => {
        localStorage.removeItem('userInfo');
        queryClient.clear();
        setUser(null);
    };

    const register = async (name, email, password, role, extras = {}) => {
        try {
            const { data } = await api.post('/auth/register', { name, email, password, role, ...extras });
            saveSession(data);
            return data;
        } catch (error) {
            throw new Error(error.response?.data?.message || 'Registration failed');
        }
    };

    return (
        <AuthContext.Provider value={{ user, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    );
};
