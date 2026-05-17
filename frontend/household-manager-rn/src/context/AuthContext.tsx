import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { apiRequest } from '@/lib/api';
import type { AuthResponse, User } from '@/types/api';

type StoredSession = {
  token: string;
  refreshToken: string;
  defaultPantryId?: number | null;
  user: User;
};

type AuthContextValue = {
  user: User | null;
  token: string | null;
  defaultPantryId: number | null;
  ready: boolean;
  signIn: (identifier: string, password: string) => Promise<void>;
  signUp: (payload: { username: string; email: string; password: string; fullName?: string }) => Promise<void>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<void>;
};

const STORAGE_KEY = 'smartpantry.session';
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [defaultPantryId, setDefaultPantryId] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) {
          return;
        }
        const stored = JSON.parse(raw) as StoredSession;
        setUser(stored.user);
        setToken(stored.token);
        setDefaultPantryId(stored.defaultPantryId ?? null);
      })
      .finally(() => {
        if (active) {
          setReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function persistSession(response: AuthResponse) {
    const stored: StoredSession = {
      token: response.session.access_token,
      refreshToken: response.session.refresh_token,
      defaultPantryId: response.default_pantry_id ?? null,
      user: response.user,
    };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    setUser(response.user);
    setToken(response.session.access_token);
    setDefaultPantryId(response.default_pantry_id ?? null);
  }

  async function signIn(identifier: string, password: string) {
    const response = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: { identifier, password },
    });
    await persistSession(response);
  }

  async function signUp(payload: { username: string; email: string; password: string; fullName?: string }) {
    const response = await apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: {
        username: payload.username,
        email: payload.email,
        password: payload.password,
        full_name: payload.fullName || null,
      },
    });
    await persistSession(response);
  }

  async function signOut() {
    if (token) {
      try {
        await apiRequest<void>('/auth/logout', {
          method: 'POST',
          token,
        });
      } catch {
        // Ignore sign-out failures and clear local session anyway.
      }
    }
    await AsyncStorage.removeItem(STORAGE_KEY);
    setUser(null);
    setToken(null);
    setDefaultPantryId(null);
  }

  async function refreshMe() {
    if (!token) {
      return;
    }
    const me = await apiRequest<User>('/auth/me', { token });
    setUser(me);
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return;
    }
    const stored = JSON.parse(raw) as StoredSession;
    stored.user = me;
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  }

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      defaultPantryId,
      ready,
      signIn,
      signUp,
      signOut,
      refreshMe,
    }),
    [defaultPantryId, ready, token, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return context;
}
