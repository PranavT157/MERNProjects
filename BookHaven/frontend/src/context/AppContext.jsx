import React, { useState, useEffect, createContext } from 'react';
import api from '../services/api';

// eslint-disable-next-line react-refresh/only-export-components
export const AppContext = createContext();

export const AppProvider = ({ children }) => {
    const [currentView, setCurrentView] = useState('dashboard');
    const [currentUser, setCurrentUser] = useState(null);
    const [showLogin, setShowLogin] = useState(false);
    const [collections, setCollections] = useState([]);
    const [loading, setLoading] = useState(true); // For initial auth check

    useEffect(() => {
        const checkLoggedIn = async () => {
            const token = localStorage.getItem('token');
            if (token) {
                try {
                    const { data } = await api.get('/auth/me');
                    setCurrentUser(data.data.user);
                    // Fetch collections after user is confirmed
                    const collectionsRes = await api.get('/collections');
                    setCollections(collectionsRes.data.data.collections);
                } catch (error) {
                    console.error("Session invalid", error);
                    localStorage.removeItem('token');
                }
            }
            setLoading(false);
        };
        checkLoggedIn();
    }, []);

    const login = async (credentials) => {
        const { data } = await api.post('/auth/login', credentials);
        localStorage.setItem('token', data.data.token);
        const userRes = await api.get('/auth/me');
        setCurrentUser(userRes.data.data.user);
        const collectionsRes = await api.get('/collections');
        setCollections(collectionsRes.data.data.collections);
    };

    const register = async (userData) => {
        const { data } = await api.post('/auth/register', userData);
        localStorage.setItem('token', data.data.token);
        const userRes = await api.get('/auth/me');
        setCurrentUser(userRes.data.data.user);
        // New users will have default collections created by the backend, fetch them
        const collectionsRes = await api.get('/collections');
        setCollections(collectionsRes.data.data.collections);
    };

    const logout = () => {
        localStorage.removeItem('token');
        setCurrentUser(null);
        setCollections([]);
        setCurrentView('dashboard');
    };

    const value = {
        currentView, setCurrentView,
        currentUser, setCurrentUser,
        showLogin, setShowLogin,
        collections, setCollections,
        login, register, logout,
        loadingAuth: loading,
    };

    return (
        <AppContext.Provider value={value}>
            {children}
        </AppContext.Provider>
    );
};