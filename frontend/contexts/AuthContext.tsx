import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import { UserProfile, AuthContextType, MockUserCredentials } from '../types';
import { LOCALSTORAGE_KEYS } from '../constants';
import LoadingSpinner from '../components/LoadingSpinner';

const API_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // On mount, check localStorage for an existing session
  useEffect(() => {
    const restoreSession = async () => {
      setIsLoading(true);
      const savedToken = localStorage.getItem(LOCALSTORAGE_KEYS.AUTH_TOKEN);
      if (savedToken) {
        try {
          const response = await fetch(`${API_URL}/api/auth/me`, {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${savedToken}`,
            },
          });
          if (response.ok) {
            const result = await response.json();
            setToken(savedToken);
            setCurrentUser(result.data);
          } else {
            // Token expired or invalid — clean up
            localStorage.removeItem(LOCALSTORAGE_KEYS.AUTH_TOKEN);
            setToken(null);
            setCurrentUser(null);
          }
        } catch (error) {
          console.error("Failed to restore session:", error);
          localStorage.removeItem(LOCALSTORAGE_KEYS.AUTH_TOKEN);
          setToken(null);
          setCurrentUser(null);
        }
      }
      setIsLoading(false);
      setIsInitialLoad(false);
    };

    restoreSession();
  }, []);

  const login = async (username: string, password: string): Promise<void> => {
    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ message: 'Error de conexión con el servidor' }));
        throw new Error(err.message || 'Credenciales inválidas');
      }

      const data = await response.json();

      if (data.token) {
        setToken(data.token);
        setCurrentUser(data.user);
        localStorage.setItem(LOCALSTORAGE_KEYS.AUTH_TOKEN, data.token);
      } else if (data.data?.token) {
        // Support { success: true, data: { token, user } } format
        setToken(data.data.token);
        setCurrentUser(data.data.user);
        localStorage.setItem(LOCALSTORAGE_KEYS.AUTH_TOKEN, data.data.token);
      }
    } catch (error: any) {
      console.error("🔴 ERROR EN LOGIN FRONTEND:", error);
      throw error;
    }
  };

  const register = async (userData: MockUserCredentials): Promise<{ success: boolean; message?: string }> => {
    try {
      const response = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: userData.username,
          email: userData.email,
          password: userData.password,
          name: userData.name,
          role: userData.role || 'Shipper',
          companyName: userData.companyName,
        }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ message: 'Error de registro' }));
        return { success: false, message: err.message || 'Registration failed' };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, message: error.message || 'Registration failed' };
    }
  };

  const logout = async () => {
    localStorage.removeItem(LOCALSTORAGE_KEYS.AUTH_TOKEN);
    setCurrentUser(null);
    setToken(null);
  };

  const value = {
    currentUser,
    token,
    isLoading,
    login,
    register,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {isInitialLoad ? (
        <div className="flex h-screen items-center justify-center bg-[#121416]">
          <LoadingSpinner />
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
