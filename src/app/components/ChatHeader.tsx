import { Circle, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import logo from "../../assets/LogoSB100-semfundo.png";

interface ChatHeaderProps {
  isLoading: boolean;
  isDesktopSidebarOpen?: boolean;
  onToggleDesktopSidebar?: () => void;
  onOpenMobileSidebar?: () => void;
  children?: React.ReactNode;
}

export function ChatHeader({
  isLoading,
  isDesktopSidebarOpen = true,
  onToggleDesktopSidebar,
  onOpenMobileSidebar,
  children,
}: ChatHeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            {onOpenMobileSidebar && (
              <button
                type="button"
                onClick={onOpenMobileSidebar}
                aria-label="Abrir menu e histórico de conversas"
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            {onToggleDesktopSidebar && (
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
          <div className="flex items-center gap-3">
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
            {children}
          </div>
        </div>
      </div>
    </header>
  );
}
