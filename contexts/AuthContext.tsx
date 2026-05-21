import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface User {
  id: string;
  email: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const API_URL = 'http://192.168.18.18:5000/api/auth';
const USE_LOCAL_AUTH = true;

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const emailToId = (email: string) => email.toLowerCase().replace(/[^a-z0-9]/g, '_');

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

 useEffect(() => {
  const loadSession = async () => {
    try {
      const userData = await AsyncStorage.getItem('user');
      if (userData) {
        setUser(JSON.parse(userData));
      } else {
        setUser(null);
      }
    } catch (e) {
      console.warn('Session load error', e);
      setUser(null);
    } finally {
      setLoading(false); // 👈 MUST ALWAYS RUN
    }
  };

  loadSession();
}, []);

  const localSignUp = async (email: string, password: string) => {
    const key = `local_user_${email.toLowerCase()}`;
    const existing = await AsyncStorage.getItem(key);
    if (existing) throw new Error('Email already registered');
    const newUser: User = { id: emailToId(email), email: email.toLowerCase() };
    await AsyncStorage.setItem(key, JSON.stringify({ ...newUser, password }));
    await AsyncStorage.setItem('user', JSON.stringify(newUser));
    setUser(newUser);
  };

  const localSignIn = async (email: string, password: string) => {
    const key = `local_user_${email.toLowerCase()}`;
    const stored = await AsyncStorage.getItem(key);
    if (!stored) throw new Error('No account found with this email');
    const account = JSON.parse(stored);
    if (account.password !== password) throw new Error('Incorrect password');
    const u: User = { id: account.id, email: account.email };
    await AsyncStorage.setItem('user', JSON.stringify(u));
    setUser(u);
  };

  const remoteSignUp = async (email: string, password: string) => {
    const res = await fetch(`${API_URL}/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Signup failed');
    const u: User = { id: data.id || emailToId(email), email: data.email };
    await AsyncStorage.setItem('token', data.token);
    await AsyncStorage.setItem('user', JSON.stringify(u));
    setUser(u);
  };

  const remoteSignIn = async (email: string, password: string) => {
    const res = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Login failed');
    const u: User = { id: data.id || emailToId(email), email: data.email };
    await AsyncStorage.setItem('token', data.token);
    await AsyncStorage.setItem('user', JSON.stringify(u));
    setUser(u);
  };

  const signUp = USE_LOCAL_AUTH ? localSignUp : remoteSignUp;
  const signIn = USE_LOCAL_AUTH ? localSignIn : remoteSignIn;

  const signOut = async () => {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
