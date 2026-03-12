import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import { UserProfile, AuthContextType, MockUserCredentials } from '../types';
import { apiService } from '../services/apiService.config';
import { fetchWithAuth } from '../services/api/base';
import { auth } from '../src/firebase';
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { localStorageService } from '../services/localStorageService';
import LoadingSpinner from '../components/LoadingSpinner';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setIsLoading(true);
      if (firebaseUser) {
        try {
          const idToken = await firebaseUser.getIdToken();
          setToken(idToken);
          // Fetch user profile from backend
          const response = await fetchWithAuth('/api/auth/me');
          if (response.ok) {
            const result = await response.json();
            setCurrentUser(result.data);
          } else {
            setCurrentUser(null);
            setToken(null);
          }
        } catch (error) {
          console.error("Failed to fetch user profile", error);
          setCurrentUser(null);
          setToken(null);
        }
      } else {
        setCurrentUser(null);
        setToken(null);
      }
      setIsLoading(false);
      setIsInitialLoad(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async (username: string, password: string): Promise<void> => {
    try {
      // If it's not an email, we assume a structured format like the legacy one.
      const email = username.includes('@') ? username : `${username}@boosterchile.com`;
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error: any) {
      throw new Error(error.message || 'Login failed through Firebase');
    }
  };

  const register = async (userData: MockUserCredentials): Promise<{ success: boolean; message?: string }> => {
    try {
      // Only for demonstration since Firebase handles auth, but a real app 
      // might also call a backend endpoint to ensure DB creation synced.
      const email = userData.email || `${userData.username}@boosterchile.com`;
      await createUserWithEmailAndPassword(auth, email, userData.password || "Password123!");
      return { success: true };
    } catch (error: any) {
      return { success: false, message: error.message || 'Registration failed' };
    }
  };

  const logout = async () => {
    await signOut(auth);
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
