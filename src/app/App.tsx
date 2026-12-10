import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";

import {
  ApiError,
  buildApiUrl,
  buildAuthHeaders,
  notifyUnauthorized,
} from "./api/http";
import { useAuth } from "./auth/AuthContext";
import { getBackendBaseUrl } from "./backend";
import { ChatHeader } from "./components/ChatHeader";
import { ChatInput } from "./components/ChatInput";
import { ChatMessage } from "./components/ChatMessage";
import { ConversationSidebar } from "./components/ConversationSidebar";
import EvaluatorChat from "./components/EvaluatorChat";
import { useConversations } from "./conversations/ConversationsContext";
import {
  mapApiMessagesToChatMessages,
  parseStreamMetadata,
} from "./conversations/conversationsApi";
import type { ChatMessageItem } from "./conversations/types";
import { useResponseMode } from "./response-mode/ResponseModeContext";
import { readNdjsonStream } from "./streaming";
import { useUserProfile } from "./user-profile/UserProfileContext";

const WELCOME_MESSAGE_ID = "welcome-1";

const initialMessages: ChatMessageItem[] = [
  {
    id: WELCOME_MESSAGE_ID,
    text: "Olá! Sou o Agente SB100, seu assistente científico. Como posso ajudá-lo hoje?",
    isUser: false,
  },
];

const questionSuggestions = [
  "Como interpretar uma análise de solo?",
  "Qual a recomendação de calagem para citros?",
  "Qual a dose anual de boro para laranjeira?",
];

export default function App() {
  const { profileRecord } = useUserProfile();
  const { responseMode } = useResponseMode();
  const { token, isAuthenticated, logout } = useAuth();
  const {
    activeConversaId,
    isLoadingConversa,
    setActiveConversaId,
    refreshConversas,
    loadConversa,
    startNewConversa,
  } = useConversations();

  const [messages, setMessages] = useState<ChatMessageItem[]>(initialMessages);
  const [isLoading, setIsLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [backendUrl, setBackendUrl] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"chat" | "avaliador">("chat");
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const streamAbortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;

    getBackendBaseUrl().then((url) => {
      if (active) {
        setBackendUrl(url);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const abortActiveStream = useCallback(() => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    setIsLoading(false);
  }, []);

  const handleNewConversation = useCallback(() => {
    abortActiveStream();
    startNewConversa();
    setMessages(initialMessages);
    setChatError(null);
    setActiveTab("chat");
  }, [abortActiveStream, startNewConversa]);

  const handleSelectConversation = useCallback(
    async (id: string) => {
      if (isLoading) return;
      setChatError(null);
      setActiveTab("chat");

      try {
        const detail = await loadConversa(id);
        if (!detail) return;
        const mapped = mapApiMessagesToChatMessages(detail.mensagens);
        setMessages(mapped.length > 0 ? mapped : initialMessages);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return;
        }
        setChatError(
          error instanceof ApiError
            ? error.message
            : "Não foi possível carregar o histórico desta conversa.",
        );
      }
    },
    [isLoading, loadConversa],
  );

  const handleConversationDeleted = useCallback(
    (wasActive: boolean) => {
      if (wasActive) {
        abortActiveStream();
        setMessages(initialMessages);
        setChatError(null);
      }
    },
    [abortActiveStream],
  );

  const handleLogout = useCallback(() => {
    abortActiveStream();
    logout();
    setMessages(initialMessages);
    setChatError(null);
  }, [abortActiveStream, logout]);

  const handleSendMessage = async (text: string) => {
    setChatError(null);

    const userMessage: ChatMessageItem = {
      id: `user-${Date.now()}`,
      text,
      isUser: true,
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    const agentMessageId = `assistant-${Date.now() + 1}`;
    const controller = new AbortController();
    streamAbortRef.current = controller;

    try {
      const apiBaseUrl = backendUrl ?? (await getBackendBaseUrl());
      const apiUrl = buildApiUrl(apiBaseUrl, "/perguntar/stream");

      const payload: Record<string, unknown> = {
        pergunta: text,
        profile: profileRecord?.profile ?? "visitante",
        response_mode: responseMode,
      };

      if (isAuthenticated && token) {
        payload.conversa_id = activeConversaId;
      }

      const response = await fetch(apiUrl, {
        method: "POST",
        headers: buildAuthHeaders(isAuthenticated ? token : null),
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (response.status === 401) {
        notifyUnauthorized();
        throw new ApiError(
          401,
          "Sua sessão expirou. Faça login novamente para continuar.",
        );
      }

      if (!response.ok) {
        throw new ApiError(
          response.status,
          `A API retornou status ${response.status}. Tente novamente em instantes.`,
        );
      }

      if (!response.body) {
        throw new Error("A API não retornou um stream.");
      }

      setMessages((prev) => [
        ...prev,
        {
          id: agentMessageId,
          text: "",
          isUser: false,
        },
      ]);

      let resposta = "";
      let receivedConversaId: string | undefined;

      await readNdjsonStream(response.body, (data) => {
        if (controller.signal.aborted) return;

        if (data.tipo === "token") {
          resposta += String(data.conteudo ?? "");

          setMessages((prev) =>
            prev.map((message) =>
              message.id === agentMessageId
                ? {
                    ...message,
                    text: resposta,
                  }
                : message,
            ),
          );
          return;
        }

        if (data.tipo === "metadata") {
          const meta = parseStreamMetadata(data);
          if (meta.conversa_id) {
            receivedConversaId = meta.conversa_id;
          }

          setMessages((prev) =>
            prev.map((message) =>
              message.id === agentMessageId
                ? {
                    ...message,
                    text: resposta || "Sem resposta disponível.",
                    chunks: meta.chunks,
                    referencias_principais: meta.referencias_principais,
                    hallucination_flag: meta.hallucination_flag,
                    confidence_score: meta.confidence_score,
                    latencias: meta.latencias,
                  }
                : message,
            ),
          );
        }
      });

      if (controller.signal.aborted) return;

      setMessages((prev) =>
        prev.map((message) =>
          message.id === agentMessageId
            ? {
                ...message,
                text: resposta || "Sem resposta disponível.",
              }
            : message,
        ),
      );

      if (isAuthenticated && receivedConversaId) {
        setActiveConversaId(receivedConversaId);
        void refreshConversas({ silent: true });
      }
    } catch (error: unknown) {
      if (controller.signal.aborted) {
        return;
      }

      const errorMessage =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? `Erro ao conectar: ${error.message}`
            : "Erro ao conectar ao servidor.";

      setMessages((prev) => {
        const messageExists = prev.some(
          (message) => message.id === agentMessageId,
        );

        if (messageExists) {
          return prev.map((message) =>
            message.id === agentMessageId
              ? {
                  ...message,
                  text: errorMessage,
                }
              : message,
          );
        }

        return [
          ...prev,
          {
            id: agentMessageId,
            text: errorMessage,
            isUser: false,
          },
        ];
      });
    } finally {
      if (streamAbortRef.current === controller) {
        streamAbortRef.current = null;
        setIsLoading(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <ChatHeader
        isLoading={isLoading}
        isDesktopSidebarOpen={isDesktopSidebarOpen}
        onToggleDesktopSidebar={() => setIsDesktopSidebarOpen((prev) => !prev)}
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
      />

      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row lg:px-8">
        <ConversationSidebar
          activeTab={activeTab}
          isStreaming={isLoading}
          isDesktopOpen={isDesktopSidebarOpen}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          onSelectTab={setActiveTab}
          onNewConversation={handleNewConversation}
          onSelectConversation={handleSelectConversation}
          onConversationDeleted={handleConversationDeleted}
          onLogout={handleLogout}
        />

        <main className="min-w-0 flex-1">
          {activeTab === "chat" ? (
            <div className="flex h-[calc(100vh-140px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {chatError && (
                <div
                  role="alert"
                  className="mx-6 mt-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-900"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                    <span>{chatError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChatError(null)}
                    className="text-xs font-semibold text-rose-800 underline hover:text-rose-950"
                  >
                    Fechar
                  </button>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-6">
                {isLoadingConversa ? (
                  <div className="flex h-full items-center justify-center">
                    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm text-slate-600">
                      <Loader2 className="h-5 w-5 animate-spin text-emerald-700" aria-hidden="true" />
                      <span>Carregando histórico da conversa...</span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {messages.map((message, index) => (
                      <ChatMessage
                        key={message.id}
                        showActions={
                          !message.isUser &&
                          message.id !== WELCOME_MESSAGE_ID &&
                          !(isLoading && index === messages.length - 1)
                        }
                        message={message.text}
                        isUser={message.isUser}
                        chunks={message.chunks}
                        referencias_principais={message.referencias_principais}
                        hallucination_flag={message.hallucination_flag}
                        confidence_score={message.confidence_score}
                        latencias={message.latencias}
                      />
                    ))}

                    {isLoading && (
                      <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-5">
                        <p className="text-slate-500">
                          Agente SB100 está pensando...
                        </p>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              <div className="sticky bottom-0 border-t border-slate-200 bg-slate-50 p-5">
                <ChatInput
                  onSendMessage={handleSendMessage}
                  disabled={isLoading || isLoadingConversa}
                  suggestions={questionSuggestions}
                />
              </div>
            </div>
          ) : (
            <div className="h-[calc(100vh-140px)] overflow-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <EvaluatorChat />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
