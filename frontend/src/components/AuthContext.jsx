import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);   // checking stored token on mount

    // Restore session from localStorage
    useEffect(() => {
        const token = localStorage.getItem('inv_token');
        const stored = localStorage.getItem('inv_user');
        if (token && stored) {
            try {
                api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
                setUser(JSON.parse(stored));
            } catch { /* bad data – just skip */ }
        }
        setLoading(false);
    }, []);

    const login = useCallback(async (email, password) => {
        const res = await api.post('/auth/login', { email, password });
        const { user: u, token } = res.data;
        localStorage.setItem('inv_token', token);
        localStorage.setItem('inv_user', JSON.stringify(u));
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        setUser(u);
        return u;
    }, []);

    const register = useCallback(async (name, email, password) => {
        const res = await api.post('/auth/register', { name, email, password });
        const { user: u, token } = res.data;
        localStorage.setItem('inv_token', token);
        localStorage.setItem('inv_user', JSON.stringify(u));
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        setUser(u);
        return u;
    }, []);

    const logout = useCallback(async () => {
        try { await api.post('/auth/logout'); } catch { /* ignore network err */ }
        localStorage.removeItem('inv_token');
        localStorage.removeItem('inv_user');
        delete api.defaults.headers.common['Authorization'];
        setUser(null);
    }, []);

    const updateProfile = useCallback(async (data) => {
        const res = await api.put('/auth/profile', data);
        const u = res.data;
        localStorage.setItem('inv_user', JSON.stringify(u));
        setUser(u);
        return u;
    }, []);

    return (
        <AuthContext.Provider value={{ user, loading, login, register, logout, updateProfile }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
    return ctx;
}
