# Classificação do perfil do usuário

Leia esta referência ao alterar o onboarding, preferências do usuário ou funcionalidades que consumam a classificação local.

## Modelo e localização

O recurso vive em `src/app/user-profile/` e reconhece sete perfis: `produtor_rural`, `cooperativa`, `empresa`, `pesquisador_universitario`, `tecnico`, `instituicao_publica` e `visitante`.

- `decisionTree.ts`: perguntas, opções, destinos e transições puras da árvore declarativa.
- `storage.ts`: schema versão 1, parsing defensivo e adaptador de persistência.
- `profileStore.ts`: API central `getUserProfile`/`setUserProfile`, fallback em memória e eventos da mesma aba.
- `UserProfileContext.tsx`: estado React, sincronização entre abas e abertura para reclassificação.
- `UserProfileModal.tsx`: Dialog acessível do primeiro acesso e da alteração voluntária.

## Persistência e consumo

A chave `user_profile` contém `{ version: 1, profile, classifiedAt, classificationMethod }`. `classificationMethod` é `visitor` somente para Visitante e `decision_tree` para os demais perfis. Dados ausentes, corrompidos, de versão incompatível ou semanticamente inválidos não são classificação válida.

Componentes React devem usar `useUserProfile()` para renderização reativa e `openProfileClassification()` para iniciar uma alteração. Código fora da árvore React pode consultar `getUserProfile()`. O evento nativo `storage` sincroniza outras abas; um evento local mantém consumidores da mesma aba atualizados. Perfil é preferência local, nunca autenticação ou autorização.

## Regras de evolução

- Preserve a árvore como dados separados da apresentação e mantenha todos os destinos alcançáveis.
- Não persista respostas intermediárias nem dados pessoais.
- Exija confirmação para os seis perfis principais; Visitante é a saída imediata explícita.
- Em reclassificação cancelada, preserve o registro anterior.
- Alterações no schema exigem nova versão, migração ou invalidação explícita e testes de compatibilidade.
- Cubra transições e persistência com testes unitários; para fluxo, foco, teclado e responsividade, execute o harness real `npm run test:e2e` com Vite e Chrome DevTools ativos.
