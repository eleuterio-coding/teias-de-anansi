# O1 — Auditoria de segurança da Biblioteca 2.0 (28/11/2026)

## Evidência recebida, não publicada
Texto integral de regras entregue pelo responsável (267 linhas), capturas de users, memberships e campaigns do banco (default). Não reproduzir regras integrais, UIDs, nomes, emails, IDs de campanha, personagem ou capturas neste repositório público. Sem conexão direta ao Firebase; data/revisão publicada não verificada independentemente. As capturas são evidências estruturais, não testes de autorização.

| Evidência | Resultado |
|---|---|
| Perfis Mestre/Jogador | uid, username, role, displayName; perfil Mestre com UID igual ao ID; jogador com avatar e timestamp opcionais. ID do documento Jogador não visível na captura. |
| Vínculo Mestre operacional | ativo, papel dm, chave campanha_email, email e UID coerentes com perfil, listas de aventuras/sessões presentes, characterId nulo. |
| Vínculo Jogador operacional | ativo, papel player, chave campanha_email, username coerente, 2 aventuras, 3 sessões, personagem, UID vazio, updatedAt string. Não confundir username com alias de login. |
| Outros vínculos | 7 documentos visíveis (5 formato UUID_email e 2 prefixo e2e); um e2e observado sem email e chave baseada em identificador, não canônico. Não generalizar classificação nem excluir. |
| Campanha operacional | id coincide com os vínculos; ownerId coincide com UID do Mestre; serverUpdatedAt timestamp e updatedAt string; quatro subcoleções visíveis: adventureViews, characters, private, sessions; lista não exaustiva. |
| authorizedUsers | Coleção visível com documento ativo e isAdmin; não há match explícito nas regras fornecidas nem leitura por hx; função operacional não comprovada. Não usar como fonte de autorização nova. |

## Confronto estático
- Regras entregues: isHubMaster exige email conhecido e perfil correspondente (UID, username, role). isMember exige chave campanha_email, email/campanha coerentes, active, papel, UID coincidente ou vazio/nulo/ausente. canManage retorna isHubMaster sem exigir ownership ou membership. Não confundir com hx: bundle publicado inspecionado, resolve aliases de conta, confere perfil, consulta memberships por email (Mestre também por UID), exige vínculos ativos coerentes e ownership em todas as campanhas do Mestre. Os critérios não são idênticos.
- Jogador: isMember não valida perfil de users ou username; hx valida. Regras novas da Biblioteca devem impor verificação no backend, não confiar no filtro UI. Vínculo de Jogador com UID vazio é compatibilidade explícita, não prova de identidade por UID; preservar a conta e o vínculo, exigir perfil correspondente, conta conhecida, email autenticado e caminho canônico no protótipo. Não migrar. Email de login e username podem ser aliases.
- Regras entregues não contêm match para Biblioteca nem authorizedUsers, nem wildcard permissivo. Clientes Firestore ficam negados nesses caminhos pela ausência de allow; não inferir permissões de Admin SDK/IAM. Regras sobrepostas, Storage e IAM devem ser confrontados antes de implantação.
- Perfil Jogador só altera campos de apresentação nas regras atuais; membership só Mestre altera. Teste de negação no protótipo não substitui teste das regras existentes. canManage global é política do Hub, não alterar. Para o novo catálogo por campanha, manter proposta conservadora de ownership e vínculo canônico do Mestre (mais restritiva, não decisão definitiva para biblioteca global). Mestre continua único. Dados sintéticos com alias de jogador e emails example.invalid.
- Vínculos e2e sem email/chave canônica não conferem acesso ao novo catálogo; nenhum registro legado alterado. Não importar listas de aventura/sessão/personagem como permissões implícitas de regras RPG.

## Implementação e testes
operational-fixture.rules e operational-fixture.test.mjs: modelo sintético ajustado para perfis, chaves campanha_email, email de token, papel, alias, UID legado do Jogador, ownerId e campanha existente. Testar negações e positivos, consultas e revogação no projeto demo-hub-library. As regras reais não foram copiadas para a branch pública e não são executadas integralmente nesta suíte. A projeção JS anterior permanece consumidora de contexto verificado sintético; não é controle de autorização de backend. Não integrar ao bundle. Sem alterações em main, Firebase, layout, usuários ou Extractor. Nenhuma importação.

## Gate
Coleta 5/5 será concluída após confirmação dos logs e registro documental. P0.01/P0.02 ainda exigem escolha formal de política de visibilidade global/campanha, confirmação da revisão efetivamente publicada, testes do conjunto combinado de regras sanitizado em ambiente autorizado e validação real de acesso (sem escrita em produção). Sem direitos/contrato/validação mecânica/adapter confiável, manter todos os P0/P1 em aberto. O8 bloqueado. Não publicar.
