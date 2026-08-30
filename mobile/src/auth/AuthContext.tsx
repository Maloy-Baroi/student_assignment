import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { api, setSessionExpiredHandler } from '../api/client';
import { tokenStore } from '../api/storage';
import type { User } from '../api/types';

interface AuthTokens {
  access: string;
  refresh: string;
}

interface LoginResult {
  user: User;
  tokens: AuthTokens;
}

interface AuthValue {
  user: User | null;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export interface RegisterInput {
  email: string;
  password: string;
  password_confirm: string;
  full_name: string;
  phone_number: string;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const clearSession = useCallback(() => setUser(null), []);

  useEffect(() => {
    setSessionExpiredHandler(clearSession);
  }, [clearSession]);

  // On cold start, a stored refresh token is enough to restore the session.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await tokenStore.getAccess();
      if (token) {
        try {
          const profile = await api.get<{ user: User }>('/profile/');
          if (!cancelled) setUser(profile.user);
        } catch {
          await tokenStore.clear();
        }
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await api.post<LoginResult>('/auth/login/', { email, password });
    await tokenStore.save(result.tokens.access, result.tokens.refresh);
    setUser(result.user);
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const result = await api.post<LoginResult>('/auth/register/', input);
    await tokenStore.save(result.tokens.access, result.tokens.refresh);
    setUser(result.user);
  }, []);

  const signOut = useCallback(async () => {
    const refresh = await tokenStore.getRefresh();
    try {
      if (refresh) await api.post('/auth/logout/', { refresh });
    } catch {
      // Signing out locally must succeed even if the server call fails.
    }
    await tokenStore.clear();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const profile = await api.get<{ user: User }>('/profile/');
    setUser(profile.user);
  }, []);

  const value = useMemo(
    () => ({ user, ready, signIn, register, signOut, refreshUser }),
    [user, ready, signIn, register, signOut, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
