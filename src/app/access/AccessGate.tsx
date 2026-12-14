import { useEffect } from 'react';

import { useAuth } from '../auth/AuthContext';
import { useUserProfile } from '../user-profile/UserProfileContext';
import { WelcomeModal } from './WelcomeModal';

/**
 * Decide o que pedir a quem ainda não tem perfil salvo neste navegador:
 * - sem sessão: boas-vindas (entrar, criar conta ou visitante);
 * - com sessão (após login ou cadastro): classificação de perfil obrigatória.
 */
export function AccessGate() {
  const { isAuthenticated, isInitializing, isAuthModalOpen, openAuthModal } = useAuth();
  const { profileRecord, openProfileClassification, chooseVisitorProfile } = useUserProfile();
  const needsProfile = profileRecord === null;

  useEffect(() => {
    if (!isInitializing && isAuthenticated && needsProfile) {
      openProfileClassification();
    }
  }, [isAuthenticated, isInitializing, needsProfile, openProfileClassification]);

  return (
    <WelcomeModal
      open={needsProfile && !isInitializing && !isAuthenticated && !isAuthModalOpen}
      onLogin={() => openAuthModal('login')}
      onRegister={() => openAuthModal('register')}
      onVisitor={chooseVisitorProfile}
    />
  );
}
