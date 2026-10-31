import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthResponse, User } from '@dnd55/shared';
import { api, getToken, setToken } from './api';

interface AuthState {
  user: User | null;
  loading: boolean;
  login(email: string, password: string): Promise<void>;
  register(email: string, displayName: string, password: string): Promise<void>;
  resetPassword(token: string, password: string): Promise<void>;
  logout(): Promise<void>;
}

const AuthContext = createContext<AuthState>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api<User>('GET', '/auth/me')
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const finish = (r: AuthResponse) => {
    setToken(r.token);
    setUser(r.user);
  };

  const value: AuthState = {
    user,
    loading,
    login: async (email, password) => finish(await api('POST', '/auth/login', { email, password })),
    register: async (email, displayName, password) =>
      finish(await api('POST', '/auth/register', { email, displayName, password })),
    resetPassword: async (token, password) =>
      finish(await api('POST', '/auth/reset-password', { token, password })),
    logout: async () => {
      await api('POST', '/auth/logout').catch(() => {});
      setToken(null);
      setUser(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
