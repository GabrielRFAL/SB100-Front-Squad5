import type { RefObject } from 'react';
import { Loader2, MessageCircleQuestion, RotateCw } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import type { PerguntaFrequente } from './types';
import type { EstadoFaq } from './useFaq';

interface FaqModalProps {
  aberto: boolean;
  estado: EstadoFaq;
  perguntas: PerguntaFrequente[];
  erro: string | null;
  /** Enquanto o chat responde, escolher uma pergunta fica indisponível. */
  selecaoDesabilitada: boolean;
  onSelecionar: (pergunta: PerguntaFrequente, posicao: number) => void;
  onTentarNovamente: () => void;
  /** Esc, X ou clique fora. */
  onFechar: () => void;
  /** O modal não tem DialogTrigger: o foco volta para o botão que o abriu. */
  retornoFocoRef: RefObject<HTMLButtonElement | null>;
}

function vezes(total: number): string {
  return total === 1 ? 'Feita 1 vez' : `Feita ${total} vezes`;
}

export function FaqModal({
  aberto,
  estado,
  perguntas,
  erro,
  selecaoDesabilitada,
  onSelecionar,
  onTentarNovamente,
  onFechar,
  retornoFocoRef,
}: FaqModalProps) {
  return (
    <Dialog
      open={aberto}
      onOpenChange={(valor) => {
        if (!valor) onFechar();
      }}
    >
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border-slate-200 bg-white p-6 sm:max-w-lg"
        onCloseAutoFocus={(evento) => {
          evento.preventDefault();
          retornoFocoRef.current?.focus();
        }}
      >
        <DialogHeader className="text-left">
          <div
            className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800"
            aria-hidden="true"
          >
            <MessageCircleQuestion className="h-5 w-5" />
          </div>
          <DialogTitle className="text-xl leading-tight text-slate-900">
            Perguntas Frequentes
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-slate-600">
            As perguntas que você mais fez ao Agente SB100. Escolha uma para perguntar de novo.
          </DialogDescription>
        </DialogHeader>

        {estado === 'carregando' && (
          <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-700" aria-hidden="true" />
            Carregando suas perguntas frequentes...
          </p>
        )}

        {estado === 'erro' && erro && (
          <div className="space-y-3">
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
            >
              {erro}
            </p>
            <button
              type="button"
              onClick={onTentarNovamente}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            >
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              Tentar novamente
            </button>
          </div>
        )}

        {estado === 'pronto' && perguntas.length === 0 && (
          <p className="rounded-xl bg-slate-50 px-3 py-3 text-sm leading-6 text-slate-600">
            Você ainda não tem perguntas frequentes. Faça perguntas no chat e as mais repetidas
            aparecerão aqui.
          </p>
        )}

        {estado === 'pronto' && perguntas.length > 0 && (
          <ol aria-label="Suas perguntas frequentes" className="space-y-2">
            {perguntas.map((pergunta, indice) => (
              <li key={pergunta.id}>
                <button
                  type="button"
                  disabled={selecaoDesabilitada}
                  onClick={() => onSelecionar(pergunta, indice + 1)}
                  className="flex w-full min-h-11 items-start justify-between gap-3 rounded-xl border border-emerald-100 bg-white px-3 py-2.5 text-left text-sm text-slate-800 transition-colors hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="min-w-0 break-words">{pergunta.texto}</span>
                  <span className="shrink-0 rounded-xl bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                    {vezes(pergunta.total)}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  );
}
