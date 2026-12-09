import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';

import { ApiError } from '../api/http';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import type { AuthModalMode, LoginPayload, RegisterPayload } from './types';
import { validateLoginForm, validateRegisterForm } from './validation';

interface AuthModalProps {
  open: boolean;
  mode: AuthModalMode;
  sessionNotice: string | null;
  onModeChange: (mode: AuthModalMode) => void;
  onClose: () => void;
  onLogin: (payload: LoginPayload) => Promise<void>;
  onRegister: (payload: RegisterPayload) => Promise<void>;
}

export function AuthModal({
  open,
  mode,
  sessionNotice,
  onModeChange,
  onClose,
  onLogin,
  onRegister,
}: AuthModalProps) {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ nome?: string; email?: string; senha?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setFieldErrors({});
      setSubmitError(null);
      setShowPassword(false);
    }
  }, [open]);

  const handleSwitchMode = (nextMode: AuthModalMode) => {
    onModeChange(nextMode);
    setFieldErrors({});
    setSubmitError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    if (mode === 'login') {
      const validation = validateLoginForm({ email, senha });
      if (!validation.valid) {
        setFieldErrors(validation.errors);
        return;
      }
      setFieldErrors({});
      setIsSubmitting(true);
      try {
        await onLogin({ email, senha });
        setNome('');
        setEmail('');
        setSenha('');
      } catch (error) {
        if (error instanceof ApiError) {
          if (error.status === 401) {
            setSubmitError('E-mail ou senha incorretos. Verifique seus dados e tente novamente.');
          } else {
            setSubmitError(error.message);
          }
        } else {
          setSubmitError('Não foi possível conectar ao servidor. Tente novamente.');
        }
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const validation = validateRegisterForm({ nome, email, senha });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      await onRegister({ nome, email, senha });
      setNome('');
      setEmail('');
      setSenha('');
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 409) {
          setSubmitError('Este e-mail já está cadastrado. Tente entrar com sua conta.');
        } else {
          setSubmitError(error.message);
        }
      } else {
        setSubmitError('Não foi possível criar a conta. Tente novamente.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) onClose(); }}>
      <DialogContent className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl font-semibold text-slate-900">
            {mode === 'login' ? 'Entrar no Agente SB100' : 'Criar conta no Agente SB100'}
          </DialogTitle>
          <DialogDescription className="text-sm text-slate-600">
            {mode === 'login'
              ? 'Acesse seu histórico de conversas e mantenha o contexto entre perguntas.'
              : 'Crie sua conta gratuita para salvar e retomar suas conversas.'}
          </DialogDescription>
        </DialogHeader>

        <div
          className="mt-2 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1"
          role="tablist"
          aria-label="Tipo de acesso"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => handleSwitchMode('login')}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              mode === 'login'
                ? 'bg-white text-emerald-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => handleSwitchMode('register')}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              mode === 'register'
                ? 'bg-white text-emerald-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Criar conta
          </button>
        </div>

        {sessionNotice && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>{sessionNotice}</span>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-nome" className="block text-sm font-medium text-slate-700">
                Nome completo
              </label>
              <input
                id="auth-nome"
                type="text"
                autoComplete="name"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                disabled={isSubmitting}
                placeholder="Ex.: Maria Oliveira"
                aria-invalid={Boolean(fieldErrors.nome)}
                aria-describedby={fieldErrors.nome ? 'auth-nome-error' : undefined}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-colors placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50"
              />
              {fieldErrors.nome && (
                <p id="auth-nome-error" className="mt-1 text-xs text-rose-700">
                  {fieldErrors.nome}
                </p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700">
              E-mail
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
              placeholder="voce@exemplo.com"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-colors placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50"
            />
            {fieldErrors.email && (
              <p id="auth-email-error" className="mt-1 text-xs text-rose-700">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="auth-senha" className="block text-sm font-medium text-slate-700">
              Senha
            </label>
            <div className="relative mt-1.5">
              <input
                id="auth-senha"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                disabled={isSubmitting}
                placeholder={mode === 'register' ? 'Mínimo de 6 caracteres' : 'Digite sua senha'}
                aria-invalid={Boolean(fieldErrors.senha)}
                aria-describedby={fieldErrors.senha ? 'auth-senha-error' : undefined}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 shadow-sm transition-colors placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.senha && (
              <p id="auth-senha-error" className="mt-1 text-xs text-rose-700">
                {fieldErrors.senha}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-emerald-400"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {mode === 'login' ? 'Entrar' : 'Criar conta'}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
