# Hub ↔ RPG Extractor — hub-extractor-diagnostic/1.0

Contrato unilateral de diagnóstico do Hub, candidato a protocolo de interoperabilidade; não é autorização oficial bilateral nem homologação. Extractor distribuição 2.0.0, Biblioteca 1.2. Importação, publicação, execução mecânica e persistência sempre bloqueadas.

## Entrada e invariantes
ZIP32 STORE UTF-8, sem extras/comentários, até 128 MiB e 4096 entradas. Validação de diretórios, caminhos, CRC32, SHA-256 global (coerência interna, não autenticidade). manifesto.json versão 2.0.0, bloquear_importacao true, integrationStatus bloqueada_sem_contrato_oficial. multissistemas/manifesto.json escopo explícito e homologacao bloqueada; rc4/diagnostico.json coerente com manifesto, official false, bloquear_importacao true, planStatus simulado ou bloqueado. Índices rc1/identidades.jsonl e multissistemas/identidades.jsonl: identidades únicas, vínculo individual com registros brutos, conteúdo e revisão por hash canônico, cobertura integral. D&D usa registros.jsonl e dependencias/materializadas.jsonl; PF2e usa registros-nativos.jsonl. Localizadores D&D conferidos. PF2e: tipo, _id, nome, publicação, remaster, licença declarada, localId path#_id, pointer vazio do registro e source correspondente a system.publication ou system.details.publication; dois metadados presentes devem concordar.

## Saída
valid true significa diagnóstico estrutural aceito; interopVersion hub-extractor-diagnostic/1.0, format RPG Extractor 2.0.0, importAllowed false, errors, verifiedFiles, scope, planStatus, counts, preview e limits. Preview contém sistemas, publicações, candidatos e pendências; somente registros principais do escopo selecionado com categoria reconhecida são candidatos. Não são registros publicáveis. Sem tradução automática para IDs do contrato JSON Hub 1.1, sem execução de componentes ou dependências, sem concessão de visibilidade.

## Escopos
D&D dnd5e-5etools / dnd5e / 5e-2024-revisada / XPHB; PF2e pf2e-foundry / pf2e / remaster / Pathfinder Player Core. Reconhecimento não comprova escopo integral. Certificação do Extractor 2.0.0 restringe PF2e a ações básicas, não ao livro inteiro.

## Evidência e gates
Fontes: Extractor CERTIFICACAO-2.0.md (blob c1b4882a9506c0e234a4769d298cc8a51602f46d), adapters/pf2e.js (9eefcc68b1a167eb2694c0d96e03358799072ca9), rc1.js (8956315c89c17b5dd260b3290560beb88d931ffa). CI anterior: run 46151466597, 25/25 testes sintéticos aprovados. Ampliação para 29 casos implementada, resultado depende de nova execução. Workflow sem deploy; checkout/setup-node v5 para runtime Node 24, testes Node 22. Avisos devem ser conferidos nos novos logs.
Pendências: validação integral dos schemas e selos do Extractor, aceitação dos ZIPs originais, comparação executável 1.1/1.2, aprovação bilateral, proveniência/licenças, navegador, autorização Firebase e estratégia de persistência. Não publicar ZIPs nem relaxar bloqueios. PR #290 permanece rascunho.
