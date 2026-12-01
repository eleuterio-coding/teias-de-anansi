# Biblioteca 2.0 — escopo vigente

# Escopo corrigido — livros fornecidos pelo usuário (30/11/2026)
Esta decisão substitui as aprovações anteriores relativas ao SRD. É proibido utilizar SRD de qualquer versão como fonte, complemento, fallback, oráculo ou base de homologação. A única fonte primária admissível são os livros originais disponibilizados pelo usuário para este projeto, com identificação de sistema, edição, publicação, idioma, revisão, SHA-256 e localizador documental. Regras da Casa são camada separada, somente se fornecidas pelo usuário. Não completar lacunas com fontes externas, conhecimento geral ou espelhos.
## Segregação
Código, dados, oráculos, schemas, checkpoints, documentos e workflows específicos do SRD foram retirados da árvore ativa de desenvolvimento. Histórico imutável para auditoria: Hub b4ac6bc9a07c3b7fc95aa749a82099f2eedb8b17; Extractor d476b8638e7723383fc48150b40ae475661109a2. Não executar ou promover nenhum resultado histórico do SRD. A branch do Extractor mantém o nome histórico dev/srd-5.2.1 para preservar PR e continuidade, não como indicação de fonte autorizada. Os testes SRD antigos deixam de constituir evidência de homologação ativa.
## Infraestrutura preservada
Layout, navegação, autenticação, ferramentas, Organizador existente, núcleo multissistema, validação de envelopes, integridade ZIP, metadados diagnósticos, emulador isolado, fixtures e testes independentes da fonte. O espelho 5etools e adaptadores legados de outras origens permanecem exclusivamente diagnóstico histórico/estrutural, nunca fonte primária nem autorização operacional. Não reutilizar fórmulas, tabelas, textos ou oráculos derivados do SRD sem nova extração e verificação no livro fornecido. A interface experimental específica do SRD foi retirada; reutilizar padrões de layout e integração depois de obter dados revisados dos livros.
## Fonte e direitos
Localização preliminar na Biblioteca pessoal: arquivos intitulados Livro do Jogador.pdf e Player's Handbook(2).pdf; edição, integridade e correspondência com o projeto não confirmadas nesta operação. Outros livros e suplementos devem ser identificados diretamente nos arquivos disponibilizados, sem inferir presença pela sigla XPHB/XDMG/XMM/XGE/TCE. Nenhuma fonte admitida no manifesto até conferir os bytes e metadados; nenhum PDF ou texto de livro enviado aos repositórios públicos. A disponibilidade do arquivo não prova direito de redistribuição; confirmar condições de uso e armazenamento privado antes de eventual disponibilização. Bloqueio de importação mantido.
## Roadmap (três macroetapas)
1. **O1–O4 — Fundamentos e homologação por livro.** Inventariar arquivos realmente fornecidos; conferir edição, idioma, SHA-256, páginas, imagens/tabelas e direitos; separar sistemas/edições. Extrair regras por lotes com localizadores; auditar independentemente contra os PDFs, resolver dependências sem substituição externa, registrar lacunas, testar regras; definir contrato bilateral e política de autorização real. Saída: recorte explícito revisado por livro, sem herança de homologação do SRD.
2. **O5–O7 — Operação isolada.** Reutilizar infraestrutura genérica; integrar apenas registros admitidos, persistência autorizada em homologação, consulta, criação e combate; validar regras, Regras da Casa segregadas, permissões e regressões. Saída: cadeia completa testada sem produção.
3. **O8 — Decisão final separada.** Auditoria dos gates aplicáveis, aprovação expressa, estratégia de reversão; nenhuma publicação/importação nesta operação.
Todos os P0/P1 anteriores não resolvidos continuam ativos. Os avanços de infraestrutura continuam evidência no escopo testado, mas os resultados específicos da fonte excluída são retirados da matriz de homologação. Não alterar Firebase, main, PR histórico ou publicação. Sem Codex, merge, deploy ou importação.

## Etapa 3 — Biblioteca experimental de livros
[Relatório e evidências](BIBLIOTECA-2.0-LIVROS.md). 10/10 armazenamento, 3/3 novos testes Chromium, 105/105 regressão. Infraestrutura isolada, fontes reais bloqueadas, sem homologação operacional. Próximo: admissão documental e validação da primeira exportação real em ambiente privado; integração de autorização e consulta dinâmica antes de produção.

## Etapa 4 — Fichas experimentais
[Relatório](BIBLIOTECA-2.0-FICHAS.md): infraestrutura estrutural validada no escopo sintético: 21/21 estruturais e 6/6 Chromium, confirmados em duas execuções. Nenhum cálculo ou conteúdo real; todos os gates mantidos.

Próxima etapa: infraestrutura experimental de integração do Organizador de Combate, sem mecânicas não revisadas. A validação da Etapa 4 não fecha os bloqueadores de produção.

## Etapa 5 — Organizador integrado
[Relatório](BIBLIOTECA-2.0-COMBATE.md): 30/30 estruturais e 9/9 Chromium, modo manual isolado e dados fictícios. Motor existente reutilizado sem mecânica presumida; todos os gates mantidos. Próximo: camada de Regras da Casa com segregação e validação estrutural, sem aplicar conteúdo não revisado.

## Etapa 6 — Regras da Casa
[Relatório](BIBLIOTECA-2.0-CASA.md): 40/40 estruturais, 12/12 Chromium, regressão 105/105. Ativação consultiva experimental; sem regras reais ou aplicação mecânica. Próximo: auditoria consolidada de prontidão, admissão documental privada e resolução dos gates aplicáveis antes de homologação/publicação separada.

## Etapa 7 — Auditoria de prontidão
[Relatório consolidado](BIBLIOTECA-2.0-PRONTIDAO.md): operação real bloqueada; 6 frentes parciais, 5 abertas, 0 encerradas. Caminho mínimo dentro da etapa 7; nenhuma publicação ou liberação. Checkpoint na raiz.

## Etapa 7 — avanço técnico isolado
[BIBLIOTECA-2.0-OPERACAO.md](BIBLIOTECA-2.0-OPERACAO.md): catálogo unificado, serviço persistente por contexto, 80/80 estruturais e 12/12 Chromium. Integração UI-escritor e produção continuam bloqueadas.

## Etapa 7 — interface persistente de laboratório
[Relatório](BIBLIOTECA-2.0-REMOTO.md): 80/80 Node, 5/5 HTTP, 4/4 Chromium remoto, 12/12 Chromium anterior, 105/105 regressão. Sem fontes reais ou publicação. Bloqueadores mantidos.
