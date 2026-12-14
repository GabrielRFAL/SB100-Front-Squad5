import { LogIn, Sprout, UserPlus, UserRound } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';

interface WelcomeModalProps {
  open: boolean;
  onLogin: () => void;
  onRegister: () => void;
  /** Também chamado ao fechar o modal (X, Esc ou clique fora). */
  onVisitor: () => void;
}

export function WelcomeModal({ open, onLogin, onRegister, onVisitor }: WelcomeModalProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onVisitor();
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border-slate-200 bg-white p-6 sm:max-w-md">
        <DialogHeader className="text-left">
          <div
            className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800"
            aria-hidden="true"
          >
            <Sprout className="h-5 w-5" />
          </div>
          <DialogTitle className="text-xl leading-tight text-slate-900 sm:text-2xl">
            Bem-vindo ao Agente SB100
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-slate-600">
            Entre ou crie uma conta para salvar seu histórico de conversas, ou siga como visitante
            para conhecer a plataforma.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <button
            type="button"
            onClick={onLogin}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            Entrar
          </button>
          <button
            type="button"
            onClick={onRegister}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Criar conta
          </button>
          <button
            type="button"
            onClick={onVisitor}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
          >
            <UserRound className="h-4 w-4" aria-hidden="true" />
            Entrar como visitante
          </button>
        </div>

        <p className="text-xs leading-5 text-slate-500">
          Como visitante, suas conversas não ficam salvas. Você pode entrar ou criar uma conta
          depois, pela barra lateral.
        </p>
      </DialogContent>
    </Dialog>
  );
}
