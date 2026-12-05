# Teias de Anansi — diretrizes obrigatórias

## Infraestrutura
- Trabalhar no repositório existente `eleuterio-coding/teias-de-anansi` e manter o GitHub Pages atual.
- Reutilizar o Firebase Authentication e o Firestore já existentes. Preservar UIDs, contas, senhas, perfis, vínculos e dados; não recriar usuários nem migrar ou apagar registros sem autorização explícita.

## Segurança mínima
- Apenas dois papéis autenticados: `dm` (Mestre) e `player` (Jogador), mantendo os valores já usados pelo aplicativo.
- Mestre: acesso a todo o conteúdo funcional do Hub. Jogador: acesso apenas a conteúdo liberado e aos próprios personagens ou personagens compartilhados.
- Sem cadastro público, hierarquias intermediárias ou novos sistemas de autenticação.
- Determinar o papel a partir dos perfis existentes no Firebase. Se o papel não estiver confirmado, negar acesso às áreas protegidas. Não permitir alteração do próprio papel pelo cliente.
- Aplicar autorização nas regras do Firestore e, se utilizado, do Storage; esconder menus é apenas uma conveniência visual. Não armazenar informações exclusivas do Mestre em arquivos públicos do GitHub Pages.
- Não substituir regras existentes sem primeiro inspecioná-las e validar os acessos do Mestre, Jogador e visitante não autenticado.

## Áreas
| Área | Jogador | Mestre |
|---|---|---|
| Início | Sim | Sim |
| Compêndio | Conteúdo liberado | Tudo |
| Personagens | Próprios e compartilhados | Tudo |
| Campanhas | Conteúdo liberado | Tudo |
| Ferramentas | Ferramentas permitidas | Tudo |
| Administração | Não | Sim |

A entrada e saída da sessão são funções auxiliares, não áreas adicionais. Usar a mesma estrutura para todos os sistemas de RPG.

## Layout e navegação (obrigatório)
- Todas as páginas do Hub usam o mesmo componente de layout global: cabeçalho, menu, conteúdo e rodapé; manter a mesma folha de estilos compartilhada.
- Não criar layouts, temas ou estilos exclusivos por módulo ou sistema de RPG.
- Usar o sistema visual global inspirado nas referências de interface: azul profundo, superfícies azul-acinzentadas, texto claro, ações azuis, dourado ornamental e ícones consistentes. A camada global está em `assets/hub-layout.css`. Menu lateral, barra superior, cabeçalho de página, painéis, cartões, estados e comportamento responsivo são compartilhados. Não criar dados, contagens, personagens ou atividades fictícias; funcionalidades ainda não conectadas devem ser explicitamente sinalizadas.
- Manter o registro de áreas em `assets/hub-areas.js` como fonte única para as rotas protegidas e o menu conforme o papel. Preservar a rota existente `/usuarios` para Administração; a consulta de usuários existente fica em `/usuarios/vinculos`. As subáreas derivam do mesmo registro central e usam a mesma proteção por papel.

## Ordem determinística
1. Autenticação e permissões.
2. Estrutura e navegação.
3. Início.
4. Compêndio.
5. Personagens.
6. Campanhas.
7. Ferramentas.
8. Administração.
9. Testes e validação integrados.

Validar cada etapa antes de avançar. Priorizar soluções simples, manter a sessão existente e não publicar conteúdo protegido no repositório público. Não declarar a segurança validada sem testes reais das permissões.

## Estado da estrutura
As seis áreas principais e 39 subáreas estão estruturadas (44 rotas protegidas). Biblioteca é o nome de apresentação do Compêndio, mantendo /compendio. Aventuras, Sessões e NPCs são atalhos para subáreas de Campanhas, sem duplicação. A Biblioteca apresenta Sistemas, Livros e 18 categorias; as 12 novas categorias são navegação, não novos tipos de registro homologados. O Início apresenta contexto, painel geral e acessos rápidos sem inventar dados. As páginas de grupo usam cartões de navegação compartilhados; as folhas ainda não integradas exibem estado explícito. Login, sessão e layout global foram preservados. A sintaxe JavaScript e a lógica do registro de rotas e papéis foram verificadas; a publicação no GitHub Pages, as regras do Firebase em produção e os testes autenticados ainda precisam ser validados. A visibilidade futura dos registros individuais dependerá das regras do Firestore.

## Preparação do Compêndio
Contrato estrutural inicial `hub-compendio/1.0` em `assets/compendio-contract.js`, documentado em `docs/COMPENDIO.md`. Administração oferece validação local de JSON usando o layout compartilhado. Nenhuma gravação ou importação autorizada, inclusive para arquivos estruturalmente válidos. A compatibilidade com o RPG Extractor e a política de persistência do Firestore continuam pendentes.

## Layout de referência
Busca global limitada a nomes das áreas autorizadas e filtro local de categorias da Biblioteca. Nenhuma consulta de conteúdo adicional, edição de campanha, criação de NPC, filtro de registros, atividade recente ou contador fictício foi implementado. A identidade visual usa gradientes CSS e ícones locais; não inclui as ilustrações dos mockups. Ver `tests/hub-layout-results.json` para as 20 verificações executadas. A renderização real e o acesso autenticado no GitHub Pages não foram testados.

## Página Início — painel de leitura
Implementação em `assets/hub-home-data.js` e componentes do layout compartilhado. Consulta autenticada server-only em campanhas vinculadas e subcoleções identificadas; Jogador limitado aos IDs concedidos. Sem dados fictícios, gravação ou mudança de regras. Atalhos abrem áreas existentes. Consulte `docs/INICIO.md` e `tests/hub-home-results.json` (23 verificações isoladas/estáticas). A integração com os formatos e regras reais do Firebase e a renderização autenticada ainda não foram homologadas; não declarar funcionalidade integral em produção até esses testes.

## Revisão 2 da página Início
Escopo derivado dos vínculos verificados por hx, revalidado ao fim da leitura; concessões duplicadas conflitantes bloqueadas, snapshots não confirmados rejeitados e diagnósticos por área. Miniaturas raster somente dos registros autorizados, com ícone de fallback. 37 verificações isoladas/estáticas aprovadas (`tests/hub-home-audit-results.json`), sem teste Firebase autenticado. Nenhuma gravação, mudança de regras ou novo tema. A fonte real de NPCs, Biblioteca e formatos internos de registros ainda requer conferência; não declarar homologação. Consulte `docs/INICIO.md`.

## Biblioteca multissistema 1.1
Contrato 1.0 preservado; 1.1 cobre as 18 categorias. Perfis D&D 5e 2024 XPHB e PF2e Remaster Player Core identificados sem declarar instalação. Prévia diagnóstica JSON/ZIP local exclusiva do Mestre nas rotas de importação/validação existentes, com filtros, integridade CRC32/SHA-256, identidades e metadados. Registros ambíguos e dependências segregados. Sem importação, persistência ou publicação de conteúdo. 27 verificações isoladas e estáticas aprovadas (`tests/hub-library-1.1-results.json`); falta testar os ZIPs originais, o navegador e as regras Firebase. Contrato de interoperabilidade oficial e homologação continuam bloqueados. Ver `docs/COMPENDIO.md`.

## Política de fontes obrigatória (30/11/2026)
Aplicar SOURCE-POLICY.json e SOURCE-SCOPE.md: somente livros originais fornecidos pelo usuário. Nunca usar SRD ou espelhos como fonte normativa, complemento ou oráculo. Sem conteúdo protegido em GitHub público. Importação bloqueada.
