import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { User } from '../models/user.model';
import {
  getCurrentAccessToken,
  login,
  loginWithGoogle,
  logout as logoutService,
  restoreSession,
} from '../services/auth.service';
import { getAccessToken, onAccessTokenChanged, onSessionExpired } from '../services/sessionTokens';

interface AuthContextValue {
  user: User | null;
  accountRole: User['role'] | null;
  accessToken: string | null;
  isInitializing: boolean;
  initializationError: string | null;
  signIn: (email: string, password: string) => Promise<User>;
  signInWithGoogle: (input: { credential?: string; accessToken?: string }) => Promise<User>;
  logout: () => Promise<void>;
  retryInitialization: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function userFacingRole(user: User): User {
  return user.role === 'ADMIN' ? { ...user, role: 'USER' } : user;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accountRole, setAccountRole] = useState<User['role'] | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(getAccessToken);
  const [isInitializing, setIsInitializing] = useState(true);
  const [initializationError, setInitializationError] = useState<string | null>(null);

  const retryInitialization = useCallback(async () => {
    setIsInitializing(true);
    setInitializationError(null);
    try {
      const restoredUser = await restoreSession();
      setAccountRole(restoredUser?.role ?? null);
      setUser(restoredUser ? userFacingRole(restoredUser) : null);
      setAccessToken(getCurrentAccessToken());
    } catch (error) {
      setUser(null);
      setAccountRole(null);
      setAccessToken(getAccessToken());
      setInitializationError(
        error instanceof Error ? error.message : 'No se pudo restaurar la sesión.',
      );
    } finally {
      setIsInitializing(false);
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const authenticatedUser = await login(email, password);
    setAccountRole(authenticatedUser.role);
    setUser(userFacingRole(authenticatedUser));
    setAccessToken(getCurrentAccessToken());
    setInitializationError(null);
    return authenticatedUser;
  }, []);

  const signInWithGoogle = useCallback(
    async (input: { credential?: string; accessToken?: string }) => {
      const authenticatedUser = await loginWithGoogle(input);
      setAccountRole(authenticatedUser.role);
      setUser(userFacingRole(authenticatedUser));
      setAccessToken(getCurrentAccessToken());
      setInitializationError(null);
      return authenticatedUser;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await logoutService();
    } finally {
      setUser(null);
      setAccountRole(null);
      setAccessToken(null);
    }
  }, []);

  useEffect(() => {
    const unsubscribeAccessToken = onAccessTokenChanged(setAccessToken);
    const unsubscribe = onSessionExpired(() => {
      setUser(null);
      setAccountRole(null);
      setAccessToken(null);
      setIsInitializing(false);
    });
    void retryInitialization();
    return () => {
      unsubscribeAccessToken();
      unsubscribe();
    };
  }, [retryInitialization]);

  const value = useMemo(
    () => ({
      user,
      accountRole,
      accessToken,
      isInitializing,
      initializationError,
      signIn,
      signInWithGoogle,
      logout,
      retryInitialization,
    }),
    [
      user,
      accountRole,
      accessToken,
      isInitializing,
      initializationError,
      signIn,
      signInWithGoogle,
      logout,
      retryInitialization,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
}
