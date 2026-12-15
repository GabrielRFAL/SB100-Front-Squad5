import { Loader2, UserRoundCheck } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { USER_PROFILE_LABELS } from '../user-profile/types';
import type { SugestaoPerfil } from './types';

interface SugestaoPerfilModalProps {
  sugestao: SugestaoPerfil | null;
  isDecidindo: boolean;
  erro: string | null;
  onAceitar: () => void;
  onRecusar: () => void;
  /** Esc, X ou clique fora. */
  onFechar: () => void;
}

export function SugestaoPerfilModal({
  sugestao,
  isDecidindo,
  erro,
  onAceitar,
  onRecusar,
  onFechar,
}: SugestaoPerfilModalProps) {
  const sugerido = sugestao ? USER_PROFILE_LABELS[sugestao.perfil_sugerido] : '';
  const atual = sugestao ? USER_PROFILE_LABELS[sugestao.perfil_atual] : '';

  return (
    <Dialog
      open={sugestao !== null}
      onOpenChange={(aberto) => {
        if (!aberto) onFechar();
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border-slate-200 bg-white p-6 sm:max-w-md">
        <DialogHeader className="text-left">
          <div
            className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800"
            aria-hidden="true"
          >
            <UserRoundCheck className="h-5 w-5" />
          </div>
          <DialogTitle className="text-xl leading-tight text-slate-900">
            Sugestão de perfil
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-slate-600">
            Pelas suas perguntas, o perfil <strong className="text-slate-900">{sugerido}</strong>{' '}
            parece mais adequado para você. Seu perfil atual é{' '}
            <strong className="text-slate-900">{atual}</strong>. Deseja mudar?
          </DialogDescription>
        </DialogHeader>

        {sugestao && sugestao.termos_identificados.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-slate-500">
              Identificamos nas suas perguntas:
            </p>
            <ul
              aria-label="Termos identificados nas suas perguntas"
              className="mt-2 flex flex-wrap gap-2"
            >
              {sugestao.termos_identificados.map((termo) => (
                <li
                  key={termo}
                  className="rounded-xl bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                >
                  {termo}
                </li>
              ))}
            </ul>
          </div>
        )}

        {erro && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
          >
            {erro}
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onAceitar}
            disabled={isDecidindo}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDecidindo && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Mudar para {sugerido}
          </button>
          <button
            type="button"
            onClick={onRecusar}
            disabled={isDecidindo}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Manter perfil atual
          </button>
        </div>

        <p className="text-xs leading-5 text-slate-500">
          Você pode trocar o perfil a qualquer momento em “Meu perfil”, na barra lateral.
        </p>
      </DialogContent>
    </Dialog>
  );
}
