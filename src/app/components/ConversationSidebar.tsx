import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  LogIn,
  LogOut,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';

import { ApiError } from '../api/http';
import { useAuth } from '../auth/AuthContext';
import { useConversations } from '../conversations/ConversationsContext';
import type { ConversaResumo } from '../conversations/types';
import { useUserProfile } from '../user-profile/UserProfileContext';
import { USER_PROFILE_LABELS } from '../user-profile/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

interface ConversationSidebarProps {
  activeTab: 'chat' | 'avaliador';
  isStreaming: boolean;
  isDesktopOpen: boolean;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectTab: (tab: 'chat' | 'avaliador') => void;
  onNewConversation: () => void;
  onSelectConversation: (id: string) => void;
  onConversationDeleted: (wasActive: boolean) => void;
  onLogout: () => void;
}

function getInitials(nome: string): string {
  const parts = nome.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ConversationSidebar({
  activeTab,
  isStreaming,
  isDesktopOpen,
  isMobileOpen,
  onCloseMobile,
  onSelectTab,
  onNewConversation,
  onSelectConversation,
  onConversationDeleted,
  onLogout,
}: ConversationSidebarProps) {
  const { profileRecord, openProfileClassification } = useUserProfile();
  const { usuario, isAuthenticated, isInitializing, openAuthModal } = useAuth();
  const {
    conversas,
    activeConversaId,
    isLoadingList,
    listError,
    isLoadingConversa,
    refreshConversas,
    renameConversaById,
    deleteConversaById,
  } = useConversations();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [isSavingRename, setIsSavingRename] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ConversaResumo | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleStartRename = (conversa: ConversaResumo) => {
    setActionError(null);
    setEditingId(conversa.id);
    setEditingTitle(conversa.titulo);
  };

  const handleCancelRename = () => {
    setEditingId(null);
    setEditingTitle('');
    setActionError(null);
  };

  const handleSubmitRename = async (event: FormEvent, id: string) => {
    event.preventDefault();
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      setActionError('O título da conversa não pode ficar vazio.');
      return;
    }

    setIsSavingRename(true);
    setActionError(null);
    try {
      await renameConversaById(id, trimmed);
      setEditingId(null);
      setEditingTitle('');
    } catch (error) {
      setActionError(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível renomear a conversa.',
      );
    } finally {
      setIsSavingRename(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      const { wasActive } = await deleteConversaById(deleteTarget.id);
      setDeleteTarget(null);
      onConversationDeleted(wasActive);
    } catch (error) {
      setActionError(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível excluir a conversa.',
      );
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Cabeçalho mobile */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-3 lg:hidden">
        <span className="text-sm font-semibold text-slate-900">Menu e Histórico</span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar barra lateral"
          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Seletor de Modo */}
      <div className="pt-3 lg:pt-0">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          Modo
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => {
              onSelectTab('chat');
              onCloseMobile();
            }}
            className={`rounded-xl px-3 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              activeTab === 'chat'
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-900 shadow-sm'
                : 'text-slate-700 hover:bg-white hover:text-slate-900'
            }`}
          >
            Chat padrão
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectTab('avaliador');
              onCloseMobile();
            }}
            className={`rounded-xl px-3 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              activeTab === 'avaliador'
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-900 shadow-sm'
                : 'text-slate-700 hover:bg-white hover:text-slate-900'
            }`}
          >
            Chat avaliador
          </button>
        </div>
      </div>

      {/* Botão + Nova conversa */}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => {
            onNewConversation();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Nova conversa
        </button>
      </div>

      {/* Histórico de Conversas */}
      <div className="mt-4 flex min-h-0 flex-1 flex-col border-t border-slate-200 pt-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
            Conversas
          </p>
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => refreshConversas()}
              disabled={isLoadingList}
              aria-label="Atualizar lista de conversas"
              className="rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoadingList ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          )}
        </div>

        {actionError && (
          <div
            role="alert"
            className="mt-2 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-700" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
        )}

        <div className="mt-2.5 flex-1 overflow-y-auto pr-0.5">
          {isInitializing ? (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-700" aria-hidden="true" />
              <span>Verificando sessão...</span>
            </div>
          ) : !isAuthenticated ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
              <p className="text-xs leading-relaxed text-slate-600">
                Entre ou crie uma conta para salvar seu histórico e manter o contexto entre perguntas.
              </p>
              <div className="mt-3 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    openAuthModal('login');
                    onCloseMobile();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    openAuthModal('register');
                    onCloseMobile();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Criar conta
                </button>
              </div>
            </div>
          ) : isLoadingList && conversas.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-700" aria-hidden="true" />
              <span>Carregando conversas...</span>
            </div>
          ) : listError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
            >
              <p>{listError}</p>
              <button
                type="button"
                onClick={() => refreshConversas()}
                className="mt-2 font-semibold text-rose-800 underline hover:text-rose-950"
              >
                Tentar novamente
              </button>
            </div>
          ) : conversas.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
              Nenhuma conversa ainda
            </p>
          ) : (
            <ul className="space-y-1.5" aria-label="Histórico de conversas">
              {conversas.map((conversa) => {
                const isActive = conversa.id === activeConversaId;
                const isEditing = editingId === conversa.id;

                return (
                  <li key={conversa.id} className="group relative">
                    {isEditing ? (
                      <form
                        onSubmit={(e) => handleSubmitRename(e, conversa.id)}
                        className="flex items-center gap-1 rounded-xl border border-emerald-300 bg-white p-1.5 shadow-sm"
                      >
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') handleCancelRename();
                          }}
                          autoFocus
                          disabled={isSavingRename}
                          aria-label="Novo título da conversa"
                          className="min-w-0 flex-1 rounded-lg px-2 py-1 text-xs text-slate-900 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={isSavingRename}
                          aria-label="Salvar título"
                          className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                        >
                          {isSavingRename ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelRename}
                          disabled={isSavingRename}
                          aria-label="Cancelar renomeação"
                          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <div
                        className={`flex items-center gap-1 rounded-xl border transition-colors ${
                          isActive
                            ? 'border-emerald-200 bg-emerald-50/90 text-emerald-950 shadow-sm'
                            : 'border-transparent bg-transparent text-slate-700 hover:border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={isLoadingConversa || isStreaming}
                          onClick={() => {
                            onSelectConversation(conversa.id);
                            onCloseMobile();
                          }}
                          title={conversa.titulo}
                          className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <MessageSquare
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{conversa.titulo}</span>
                        </button>

                        <div className="flex shrink-0 items-center gap-0.5 pr-1.5 opacity-100 transition-opacity lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => handleStartRename(conversa)}
                            aria-label={`Renomear conversa ${conversa.titulo}`}
                            title="Renomear"
                            className="rounded-lg p-1 text-slate-500 transition-colors hover:bg-white hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(conversa)}
                            aria-label={`Excluir conversa ${conversa.titulo}`}
                            title="Excluir"
                            className="rounded-lg p-1 text-slate-500 transition-colors hover:bg-white hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Meu Perfil */}
      <div className="mt-4 border-t border-slate-200 pt-3.5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
          Meu perfil
        </p>
        <p className="mt-1.5 text-sm font-semibold text-slate-900">
          {profileRecord ? USER_PROFILE_LABELS[profileRecord.profile] : 'Não classificado'}
        </p>
        <button
          type="button"
          onClick={openProfileClassification}
          className="mt-2 min-h-9 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-left text-xs font-semibold text-emerald-800 transition-colors hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
        >
          Alterar meu perfil
        </button>
      </div>

      {/* Rodapé do usuário logado */}
      {isAuthenticated && usuario && (
        <div className="mt-3.5 border-t border-slate-200 pt-3.5">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-900"
              aria-hidden="true"
            >
              {getInitials(usuario.nome)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900" title={usuario.nome}>
                {usuario.nome}
              </p>
              <p className="truncate text-xs text-slate-500" title={usuario.email}>
                {usuario.email}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onLogout();
                onCloseMobile();
              }}
              aria-label="Sair da conta"
              title="Sair"
              className="flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Sidebar Desktop */}
      {isDesktopOpen && (
        <aside
          aria-label="Barra lateral de navegação e conversas"
          className="hidden h-[calc(100vh-140px)] w-72 shrink-0 flex-col rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm lg:flex"
        >
          {sidebarContent}
        </aside>
      )}

      {/* Drawer Mobile */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu e histórico de conversas">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 flex h-full w-80 max-w-[85vw] flex-col bg-white p-4 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Modal de confirmação de exclusão */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeleteTarget(null);
        }}
      >
        <DialogContent className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
          <DialogHeader className="text-left">
            <DialogTitle className="text-lg font-semibold text-slate-900">
              Excluir conversa?
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-600">
              A conversa{' '}
              <span className="font-semibold text-slate-800">
                “{deleteTarget?.titulo}”
              </span>{' '}
              e todas as suas mensagens serão removidas permanentemente.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setDeleteTarget(null)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 disabled:bg-rose-400"
            >
              {isDeleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Excluir
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
