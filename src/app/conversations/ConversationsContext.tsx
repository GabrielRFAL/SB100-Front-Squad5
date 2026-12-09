import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { ApiError } from '../api/http';
import { useAuth } from '../auth/AuthContext';
import {
  deleteConversa,
  getConversa,
  listConversas,
  renameConversa,
} from './conversationsApi';
import type { ConversaDetalhe, ConversaResumo } from './types';

interface ConversationsContextValue {
  conversas: ConversaResumo[];
  activeConversaId: string | null;
  isLoadingList: boolean;
  listError: string | null;
  isLoadingConversa: boolean;
  setActiveConversaId: (id: string | null) => void;
  refreshConversas: (options?: { silent?: boolean }) => Promise<void>;
  loadConversa: (id: string) => Promise<ConversaDetalhe | null>;
  startNewConversa: () => void;
  renameConversaById: (id: string, titulo: string) => Promise<ConversaResumo>;
  deleteConversaById: (id: string) => Promise<{ wasActive: boolean }>;
}

const ConversationsContext = createContext<ConversationsContextValue | null>(null);

export function ConversationsProvider({ children }: { children: ReactNode }) {
  const { token, isAuthenticated } = useAuth();
  const [conversas, setConversas] = useState<ConversaResumo[]>([]);
  const [activeConversaId, setActiveConversaId] = useState<string | null>(null);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [isLoadingConversa, setIsLoadingConversa] = useState(false);

  const loadAbortRef = useRef<AbortController | null>(null);

  const refreshConversas = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!token || !isAuthenticated) {
        setConversas([]);
        setListError(null);
        return;
      }

      if (!options?.silent) {
        setIsLoadingList(true);
      }
      setListError(null);

      try {
        const list = await listConversas(token);
        setConversas(list);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return;
        }
        setListError(
          error instanceof ApiError
            ? error.message
            : 'Não foi possível carregar suas conversas.',
        );
      } finally {
        if (!options?.silent) {
          setIsLoadingList(false);
        }
      }
    },
    [token, isAuthenticated],
  );

  useEffect(() => {
    if (!isAuthenticated || !token) {
      loadAbortRef.current?.abort();
      setConversas([]);
      setActiveConversaId(null);
      setListError(null);
      setIsLoadingList(false);
      setIsLoadingConversa(false);
      return;
    }

    refreshConversas();
  }, [isAuthenticated, token, refreshConversas]);

  const loadConversa = useCallback(
    async (id: string): Promise<ConversaDetalhe | null> => {
      if (!token || !isAuthenticated) return null;

      loadAbortRef.current?.abort();
      const controller = new AbortController();
      loadAbortRef.current = controller;

      setIsLoadingConversa(true);
      try {
        const detail = await getConversa(token, id, { signal: controller.signal });
        if (controller.signal.aborted) return null;
        setActiveConversaId(detail.id);
        return detail;
      } catch (error) {
        if (controller.signal.aborted) return null;
        throw error;
      } finally {
        if (loadAbortRef.current === controller) {
          setIsLoadingConversa(false);
        }
      }
    },
    [token, isAuthenticated],
  );

  const startNewConversa = useCallback(() => {
    loadAbortRef.current?.abort();
    setActiveConversaId(null);
  }, []);

  const renameConversaById = useCallback(
    async (id: string, titulo: string): Promise<ConversaResumo> => {
      if (!token) {
        throw new ApiError(401, 'Você precisa estar autenticado para renomear.');
      }
      const updated = await renameConversa(token, id, titulo);
      setConversas((prev) =>
        prev.map((item) => (item.id === id ? updated : item)),
      );
      return updated;
    },
    [token],
  );

  const deleteConversaById = useCallback(
    async (id: string): Promise<{ wasActive: boolean }> => {
      if (!token) {
        throw new ApiError(401, 'Você precisa estar autenticado para excluir.');
      }
      await deleteConversa(token, id);
      const wasActive = activeConversaId === id;
      setConversas((prev) => prev.filter((item) => item.id !== id));
      if (wasActive) {
        setActiveConversaId(null);
      }
      return { wasActive };
    },
    [token, activeConversaId],
  );

  const value = useMemo<ConversationsContextValue>(
    () => ({
      conversas,
      activeConversaId,
      isLoadingList,
      listError,
      isLoadingConversa,
      setActiveConversaId,
      refreshConversas,
      loadConversa,
      startNewConversa,
      renameConversaById,
      deleteConversaById,
    }),
    [
      conversas,
      activeConversaId,
      isLoadingList,
      listError,
      isLoadingConversa,
      refreshConversas,
      loadConversa,
      startNewConversa,
      renameConversaById,
      deleteConversaById,
    ],
  );

  return (
    <ConversationsContext.Provider value={value}>
      {children}
    </ConversationsContext.Provider>
  );
}

export function useConversations(): ConversationsContextValue {
  const context = useContext(ConversationsContext);
  if (!context) {
    throw new Error('useConversations deve ser usado dentro de ConversationsProvider.');
  }
  return context;
}
