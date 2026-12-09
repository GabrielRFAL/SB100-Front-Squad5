export interface AuthUsuario {
  id: string;
  nome: string;
  email: string;
  criado_em: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  usuario: AuthUsuario;
}

export interface LoginPayload {
  email: string;
  senha: string;
}

export interface RegisterPayload {
  nome: string;
  email: string;
  senha: string;
}

export type AuthModalMode = 'login' | 'register';
