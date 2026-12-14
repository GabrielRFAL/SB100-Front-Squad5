import {
  Circle,
  FlaskConical,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import logo from "../../assets/LogoSB100-semfundo.png";

export type AppWorkspace = "chats" | "mlflow";

interface ChatHeaderProps {
  isLoading: boolean;
  workspace?: AppWorkspace;
  onWorkspaceChange?: (workspace: AppWorkspace) => void;
  isDesktopSidebarOpen?: boolean;
  onToggleDesktopSidebar?: () => void;
  onOpenMobileSidebar?: () => void;
  children?: React.ReactNode;
}

export function ChatHeader({
  isLoading,
  workspace = "chats",
  onWorkspaceChange,
  isDesktopSidebarOpen = true,
  onToggleDesktopSidebar,
  onOpenMobileSidebar,
  children,
}: ChatHeaderProps) {
  const showSidebarControls = workspace === "chats";

  return (
    <header className="border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            {showSidebarControls && onOpenMobileSidebar && (
              <button
                type="button"
                onClick={onOpenMobileSidebar}
                aria-label="Abrir menu e histórico de conversas"
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            {showSidebarControls && onToggleDesktopSidebar && (
              <button
                type="button"
                onClick={onToggleDesktopSidebar}
                aria-label={isDesktopSidebarOpen ? "Recolher barra lateral" : "Expandir barra lateral"}
                title={isDesktopSidebarOpen ? "Recolher barra lateral" : "Expandir barra lateral"}
                className="hidden rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 lg:inline-flex"
              >
                {isDesktopSidebarOpen ? (
                  <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            )}
            <img src={logo} alt="Logo SB100" className="h-10 w-auto" />
            <div className="h-10 w-1 rounded-full bg-emerald-800" />
            <div>
              <h1 className="text-xl tracking-tight text-slate-900 sm:text-2xl">Agente SB100</h1>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">Assistente Científico</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {onWorkspaceChange && (
              <nav
                aria-label="Áreas principais"
                className="inline-flex rounded-2xl border border-slate-200 bg-slate-100 p-1"
              >
                <button
                  type="button"
                  aria-current={workspace === "chats" ? "page" : undefined}
                  onClick={() => onWorkspaceChange("chats")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 sm:text-sm ${
                    workspace === "chats"
                      ? "bg-white text-emerald-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  Chats
                </button>
                <button
                  type="button"
                  aria-current={workspace === "mlflow" ? "page" : undefined}
                  onClick={() => onWorkspaceChange("mlflow")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 sm:text-sm ${
                    workspace === "mlflow"
                      ? "bg-white text-emerald-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <FlaskConical className="h-4 w-4" aria-hidden="true" />
                  Experimentos MLflow
                </button>
              </nav>
            )}

            {workspace === "chats" && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
              >
                <Circle
                  className={`h-2.5 w-2.5 fill-current ${isLoading ? "animate-pulse text-amber-500" : "text-emerald-600"}`}
                  aria-hidden="true"
                />
                {isLoading ? "Digitando..." : "Online"}
              </div>
            )}
            {children}
          </div>
        </div>
      </div>
    </header>
  );
}
