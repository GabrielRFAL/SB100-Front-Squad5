import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CircleHelp, Loader2, MessageCircleQuestion } from "lucide-react";

import { AccessGate } from "./access/AccessGate";
import {
  ApiError,
  buildApiUrl,
  buildAuthHeaders,
  notifyUnauthorized,
} from "./api/http";
import { useAuth } from "./auth/AuthContext";
import { getBackendBaseUrl } from "./backend";
import { ChatHeader, type AppWorkspace } from "./components/ChatHeader";
import { ChatInput } from "./components/ChatInput";
import { ChatMessage } from "./components/ChatMessage";
import { ConversationSidebar } from "./components/ConversationSidebar";
import EvaluatorChat from "./components/EvaluatorChat";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./components/ui/dialog";
import { MlflowDashboard } from "./mlflow/MlflowDashboard";
import { useConversations } from "./conversations/ConversationsContext";
import {
  mapApiMessagesToChatMessages,
  parseStreamMetadata,
} from "./conversations/conversationsApi";
import type { ChatMessageItem } from "./conversations/types";
import { FaqModal } from "./faq/FaqModal";
import { useFaq } from "./faq/useFaq";
import { SugestaoPerfilModal } from "./recadastramento/SugestaoPerfilModal";
import { useSugestaoPerfil } from "./recadastramento/useSugestaoPerfil";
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
  const { profileRecord, applySuggestedProfile } = useUserProfile();
  const { responseMode } = useResponseMode();
  const { token, isAuthenticated, logout } = useAuth();
  const sugestaoPerfil = useSugestaoPerfil({
    token,
    isAuthenticated,
    perfilAtual: profileRecord?.profile ?? null,
    aplicarPerfil: applySuggestedProfile,
  });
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
  const [workspace, setWorkspace] = useState<AppWorkspace>("chats");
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
    // Perguntas desta sessão, para a sugestão de perfil de visitantes anônimos.
    const perguntasSessao = [
      ...messages.filter((message) => message.isUser).map((message) => message.text),
      text,
    ];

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

      void sugestaoPerfil.avaliar({
        conversaId: receivedConversaId ?? activeConversaId,
        perguntasSessao,
      });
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

  // FAQ por usuário (E07.027): só para logados; a pergunta escolhida vai para o chat.
  const faqBotaoRef = useRef<HTMLButtonElement>(null);
  const faq = useFaq({
    token,
    onSelecionar: (texto) => void handleSendMessage(texto),
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <AccessGate />
      <SugestaoPerfilModal
        sugestao={sugestaoPerfil.sugestao}
        isDecidindo={sugestaoPerfil.isDecidindo}
        erro={sugestaoPerfil.erro}
        onAceitar={sugestaoPerfil.aceitar}
        onRecusar={sugestaoPerfil.recusar}
        onFechar={sugestaoPerfil.fechar}
      />
      {sugestaoPerfil.aviso && (
        <div
          role="status"
          className="fixed bottom-4 left-4 right-4 z-[60] mx-auto flex max-w-xl items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950 shadow-lg"
        >
          <span>{sugestaoPerfil.aviso}</span>
          <button
            type="button"
            onClick={sugestaoPerfil.dispensarAviso}
            className="shrink-0 rounded-lg px-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            Fechar aviso
          </button>
        </div>
      )}
      <ChatHeader
        isLoading={isLoading}
        workspace={workspace}
        onWorkspaceChange={setWorkspace}
        isDesktopSidebarOpen={isDesktopSidebarOpen}
        onToggleDesktopSidebar={() => setIsDesktopSidebarOpen((prev) => !prev)}
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
      />

      {workspace === "mlflow" ? (
        <main>
          <MlflowDashboard />
        </main>
      ) : (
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
              <div className="border-b border-slate-100 px-4 py-3 sm:px-6 sm:py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
                      Conversa principal
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">
                      Pergunte ao Agente SB100
                    </h2>
                    <p className="mt-1 hidden text-sm text-slate-500 sm:block">
                      Explore recomendações do Boletim 100 IAC com linguagem simples e fontes rastreáveis.
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                  {isAuthenticated && (
                    <button
                      type="button"
                      ref={faqBotaoRef}
                      onClick={faq.abrir}
                      title="Perguntas Frequentes"
                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                    >
                      <MessageCircleQuestion className="h-4 w-4" aria-hidden="true" />
                      <span className="sr-only sm:not-sr-only">Perguntas Frequentes</span>
                    </button>
                  )}
                  <Dialog>
                    <DialogTrigger asChild>
                      <button
                        type="button"
                        aria-label="Ajuda: como usar o Agente SB100"
                        title="Como usar o Agente SB100"
                        className="shrink-0 rounded-full p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                      >
                        <CircleHelp className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </DialogTrigger>
                    <DialogContent className="max-h-[85vh] overflow-y-auto border-slate-200 bg-white sm:max-w-xl">
                      <DialogHeader className="text-left">
                        <DialogTitle className="text-emerald-900">
                          Como usar o Agente SB100
                        </DialogTitle>
                        <DialogDescription>
                          Um guia rápido para fazer perguntas e interpretar as respostas.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-5 text-sm leading-relaxed text-slate-700">
                        <section>
                          <h3 className="font-semibold text-slate-900">1. Faça uma pergunta</h3>
                          <p className="mt-1">
                            Digite sua dúvida no campo inferior ou escolha uma das sugestões. Quanto mais
                            contexto você fornecer, mais útil tende a ser a resposta.
                          </p>
                        </section>
                        <section>
                          <h3 className="font-semibold text-slate-900">2. Explore a resposta</h3>
                          <p className="mt-1">
                            O agente pode explicar recomendações do Boletim 100 IAC, ajudar a interpretar
                            análises de solo, comparar práticas agrícolas e organizar informações técnicas.
                          </p>
                        </section>
                        <section>
                          <h3 className="font-semibold text-slate-900">3. Continue a conversa</h3>
                          <p className="mt-1">
                            Faça perguntas complementares para aprofundar o tema. Ao entrar com sua conta,
                            suas conversas ficam salvas no histórico da barra lateral (no celular, pelo
                            botão de menu), onde você pode reabri-las ou excluí-las.
                          </p>
                        </section>
                        <section className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
                          <h3 className="font-semibold text-emerald-900">Exemplos de perguntas</h3>
                          <ul className="mt-2 list-disc space-y-1 pl-5">
                            <li>Como interpretar uma análise de solo?</li>
                            <li>Qual a recomendação de calagem para citros?</li>
                            <li>Quais informações são necessárias para calcular a necessidade de calagem?</li>
                          </ul>
                        </section>
                        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
                          <h3 className="font-semibold">Importante</h3>
                          <p className="mt-1">
                            Consulte as fontes exibidas ao final das respostas e use seu conhecimento técnico
                            para validar recomendações antes de tomar decisões no campo.
                          </p>
                        </section>
                      </div>
                      <DialogClose asChild>
                        <button
                          type="button"
                          className="w-full rounded-2xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
                        >
                          Entendi
                        </button>
                      </DialogClose>
                    </DialogContent>
                  </Dialog>
                  </div>
                </div>
              </div>

              {isAuthenticated && (
                <FaqModal
                  aberto={faq.aberto}
                  estado={faq.estado}
                  perguntas={faq.perguntas}
                  erro={faq.erro}
                  selecaoDesabilitada={isLoading || isLoadingConversa}
                  onSelecionar={faq.selecionar}
                  onTentarNovamente={faq.tentarNovamente}
                  onFechar={faq.fechar}
                  retornoFocoRef={faqBotaoRef}
                />
              )}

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
                    className="rounded text-xs font-semibold text-rose-800 underline hover:text-rose-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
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
      )}
    </div>
  );
}
