import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { ApiError, setUnauthorizedHandler } from '../api/http';
import { getMe, loginUser, registerUser } from './authApi';
import { AuthModal } from './AuthModal';
import {
  AUTH_TOKEN_STORAGE_KEY,
  clearStoredAuthToken,
  getStoredAuthToken,
  saveStoredAuthToken,
} from './storage';
import type {
  AuthModalMode,
  AuthUsuario,
  LoginPayload,
  RegisterPayload,
} from './types';

interface AuthContextValue {
  usuario: AuthUsuario | null;
  token: string | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  isAuthModalOpen: boolean;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredAuthToken());
  const [usuario, setUsuario] = useState<AuthUsuario | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(() => Boolean(getStoredAuthToken()));
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<AuthModalMode>('login');
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const clearSession = useCallback(() => {
    clearStoredAuthToken();
    setToken(null);
    setUsuario(null);
  }, []);

  const handleUnauthorized = useCallback(() => {
    clearSession();
    setSessionNotice('Sua sessão expirou ou é inválida. Faça login novamente para continuar.');
    setModalMode('login');
    setIsModalOpen(true);
  }, [clearSession]);

  useEffect(() => {
    return setUnauthorizedHandler(handleUnauthorized);
  }, [handleUnauthorized]);

  // Valida sessão existente no carregamento inicial via GET /auth/me
  useEffect(() => {
    const storedToken = getStoredAuthToken();
    if (!storedToken) {
      setIsInitializing(false);
      return;
    }

    const controller = new AbortController();
    let active = true;

    getMe(storedToken, { signal: controller.signal })
      .then((me) => {
        if (!active) return;
        setToken(storedToken);
        setUsuario(me);
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) {
          // O handler global de 401 já limpa a sessão e exibe aviso.
          return;
        }
        // Em erro de rede transitório, mantém token mas não derruba o app.
        console.warn('Falha ao validar sessão inicial:', error);
      })
      .finally(() => {
        if (active) {
          setIsInitializing(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  // Sincroniza login/logout entre abas do navegador
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== AUTH_TOKEN_STORAGE_KEY) return;
      const nextToken = event.newValue?.trim() || null;
      if (!nextToken) {
        setToken(null);
        setUsuario(null);
        return;
      }
      setToken(nextToken);
      getMe(nextToken)
        .then((me) => setUsuario(me))
        .catch(() => {
          // 401 será tratado pelo handler global.
        });
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const openAuthModal = useCallback((mode: AuthModalMode = 'login') => {
    setSessionNotice(null);
    setModalMode(mode);
    setIsModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsModalOpen(false);
    setSessionNotice(null);
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const response = await loginUser(payload);
    saveStoredAuthToken(response.access_token);
    setToken(response.access_token);
    setUsuario(response.usuario);
    setSessionNotice(null);
    setIsModalOpen(false);
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const response = await registerUser(payload);
    saveStoredAuthToken(response.access_token);
    setToken(response.access_token);
    setUsuario(response.usuario);
    setSessionNotice(null);
    setIsModalOpen(false);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setSessionNotice(null);
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      usuario,
      token,
      isAuthenticated: Boolean(token && usuario),
      isInitializing,
      isAuthModalOpen: isModalOpen,
      openAuthModal,
      closeAuthModal,
      login,
      register,
      logout,
    }),
    [
      usuario,
      token,
      isInitializing,
      isModalOpen,
      openAuthModal,
      closeAuthModal,
      login,
      register,
      logout,
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <AuthModal
        open={isModalOpen}
        mode={modalMode}
        sessionNotice={sessionNotice}
        onModeChange={setModalMode}
        onClose={closeAuthModal}
        onLogin={login}
        onRegister={register}
      />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  }
  return context;
}
