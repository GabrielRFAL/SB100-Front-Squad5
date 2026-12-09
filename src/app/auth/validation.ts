import type { LoginPayload, RegisterPayload } from './types.ts';

export interface ValidationResult {
  valid: boolean;
  errors: {
    nome?: string;
    email?: string;
    senha?: string;
  };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLoginForm(payload: LoginPayload): ValidationResult {
  const errors: ValidationResult['errors'] = {};
  const email = payload.email.trim();

  if (!email) {
    errors.email = 'Informe seu e-mail.';
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Informe um e-mail válido.';
  }

  if (!payload.senha) {
    errors.senha = 'Informe sua senha.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateRegisterForm(payload: RegisterPayload): ValidationResult {
  const errors: ValidationResult['errors'] = {};
  const nome = payload.nome.trim();
  const email = payload.email.trim();

  if (nome.length < 2) {
    errors.nome = 'O nome deve ter pelo menos 2 caracteres.';
  }

  if (!email) {
    errors.email = 'Informe seu e-mail.';
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Informe um e-mail válido.';
  }

  if (payload.senha.length < 6) {
    errors.senha = 'A senha deve ter pelo menos 6 caracteres.';
  } else if (payload.senha.length > 72) {
    errors.senha = 'A senha deve ter no máximo 72 caracteres.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
