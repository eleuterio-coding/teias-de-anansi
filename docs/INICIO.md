# Início — painel de leitura Firebase

## Interface
A página Início utiliza o componente global, os mesmos tokens CSS, ícones, cartões e navegação. Contém contexto atual (campanha, aventura, sessão atual e próxima), ações rápidas de navegação, contagens dos registros vinculados, atividade recente e novidades. Não cria um tema específico.

## Leitura e escopo
- Reutiliza Firebase Auth e a verificação OF/hx do aplicativo antes e depois da consulta. Não grava dados, não altera regras e não usa credenciais administrativas.
- Usa as leituras do servidor já presentes no SDK empacotado; rejeita snapshots de cache ou com escritas pendentes.
- Consulta memberships do email autenticado e, para Mestre, também do UID. Considera vínculos ativos, papel compatível e identidade correspondente; deduplica campanhas.
- Lê campanhas diretamente pelos IDs vinculados. Para Mestre, confirma ownerId antes de listar adventureViews, sessions e characters da campanha. Para Jogador, somente lê documentos com IDs expressamente concedidos em adventureIds, sessionIds e characterId. Não consulta private, shared, media ou coleções de outros usuários. As regras do Firestore continuam responsáveis por impor as permissões no servidor.
- A existência das coleções foi identificada pelas capturas anteriores do console; a estrutura interna, regras e permissões de produção ainda não foram verificadas. Não há confirmação de que todas as aventuras correspondam 1:1 aos documentos adventureViews ou de que todos os campos de status e data tenham os formatos previstos.
- Não escolhe registros arbitrariamente quando há mais de um candidato ao contexto atual. Próxima sessão exige status explícito e, quando disponível, data futura. Nomes, datas e status vêm dos registros consultados; a atividade recente é uma lista de timestamps de atualização, não uma trilha de auditoria.
- Leitura incompleta não vira total zero; campo de concessão ausente não significa ausência de registros. Totais abrangem apenas os documentos consultáveis das campanhas vinculadas. NPCs, Biblioteca e histórico de eventos não possuem fonte confirmada, logo não exibem contagens fictícias.
- As ações rápidas e os links do contexto levam às áreas existentes, não a formulários CRUD ou detalhes ainda não implementados. As imagens ilustrativas da referência não foram incorporadas. A seção Novidades é um link, sem feed inventado.

## Validação
23 verificações executadas sobre o módulo publicado com fixtures sintéticas em memória e API simulada, mais verificações estáticas de integração e sintaxe: tests/hub-home-results.json. Não houve consulta real ao Firebase, teste de navegador autenticado, confirmação do GitHub Pages ou auditoria das regras de produção. A integração deve ser conferida com Mestre e Jogador antes de declarar a página homologada.
