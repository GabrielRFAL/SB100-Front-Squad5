import { render } from '@testing-library/react';

import App from '../app/App';
import { AuthProvider } from '../app/auth/AuthContext';
import { ConversationsProvider } from '../app/conversations/ConversationsContext';
import { ResponseModeProvider } from '../app/response-mode/ResponseModeContext';
import { createProfileRecord, writeUserProfile } from '../app/user-profile/storage';
import type { UserProfile } from '../app/user-profile/types';
import { UserProfileProvider } from '../app/user-profile/UserProfileContext';

interface RenderAppOptions {
  /** Perfil já classificado; null mantém aberto o modal obrigatório de perfil. */
  profile?: UserProfile | null;
}

/**
 * Renderiza a aplicação com a mesma árvore de providers de src/main.tsx
 * (main.tsx monta direto no DOM e não pode ser importado nos testes).
 */
export function renderApp({ profile = 'pesquisador_universitario' }: RenderAppOptions = {}) {
  if (profile) {
    writeUserProfile(
      createProfileRecord(profile, profile === 'visitante' ? 'visitor' : 'decision_tree'),
      window.localStorage,
    );
  }

  return render(
    <UserProfileProvider>
      <ResponseModeProvider>
        <AuthProvider>
          <ConversationsProvider>
            <App />
          </ConversationsProvider>
        </AuthProvider>
      </ResponseModeProvider>
    </UserProfileProvider>,
  );
}
