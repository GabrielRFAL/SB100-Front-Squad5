import { setupServer } from 'msw/node';

// Servidor MSW compartilhado. Cada teste registra seus próprios handlers com
// server.use(...), seguindo o contrato consumido hoje pelo frontend
// (docs/auditoria/AUDITORIA_FRONTEND.md §4.2, ainda não confirmado pelo backend).
export const server = setupServer();

// Base usada pelo frontend quando public/backend_url.json não está disponível
// (src/app/backend.ts). Nos testes, os handlers da API respondem nesta origem.
export const API_BASE_URL = 'http://localhost:8000';
