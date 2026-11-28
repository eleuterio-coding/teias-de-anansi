# Hub ↔ RPG Extractor — hub-extractor-diagnostic/1.0

Contrato unilateral de diagnóstico do Hub, candidato a protocolo de interoperabilidade; não é autorização oficial bilateral nem homologação. Extractor distribuição 2.0.0, Biblioteca 1.2. Importação, publicação, execução mecânica e persistência sempre bloqueadas.

## Entrada e invariantes
ZIP32 STORE UTF-8, sem extras/comentários, até 128 MiB e 4096 entradas. Validação de diretórios, caminhos, CRC32, SHA-256 global (coerência interna, não autenticidade). manifesto.json versão 2.0.0, bloquear_importacao true, integrationStatus bloqueada_sem_contrato_oficial. multissistemas/manifesto.json escopo explícito e homologacao bloqueada; rc4/diagnostico.json coerente com manifesto, official false, bloquear_importacao true, planStatus simulado ou bloqueado. Índices rc1/identidades.jsonl e multissistemas/identidades.jsonl: identidades únicas, vínculo individual com registros brutos, conteúdo e revisão por hash canônico, cobertura integral. D&D usa registros.jsonl e dependencias/materializadas.jsonl; PF2e usa registros-nativos.jsonl. Localizadores D&D conferidos. PF2e: tipo, _id, nome, publicação, remaster, licença declarada, localId path#_id, pointer vazio do registro e source correspondente a system.publication ou system.details.publication; dois metadados presentes devem concordar.

## Saída
valid true significa diagnóstico estrutural aceito; interopVersion hub-extractor-diagnostic/1.0, format RPG Extractor 2.0.0, importAllowed false, errors, verifiedFiles, scope, planStatus, counts, preview e limits. Preview contém sistemas, publicações, candidatos e pendências; somente registros principais do escopo selecionado com categoria reconhecida são candidatos. Não são registros publicáveis. Sem tradução automática para IDs do contrato JSON Hub 1.1, sem execução de componentes ou dependências, sem concessão de visibilidade.

## Escopos
D&D dnd5e-5etools / dnd5e / 5e-2024-revisada / XPHB; PF2e pf2e-foundry / pf2e / remaster / Pathfinder Player Core. Reconhecimento não comprova escopo integral. Certificação do Extractor 2.0.0 restringe PF2e a ações básicas, não ao livro inteiro.

## Evidência e gates
Fontes: Extractor CERTIFICACAO-2.0.md (blob c1b4882a9506c0e234a4769d298cc8a51602f46d), adapters/pf2e.js (9eefcc68b1a167eb2694c0d96e03358799072ca9), rc1.js (8956315c89c17b5dd260b3290560beb88d931ffa). CI anterior: run 46151466597, 25/25 testes sintéticos aprovados. Ampliação verificada: 29/29 aprovados, zero falhas e zero ignorados, run 46151601608, job 140999225550, head 442118cb52c054bc2d7f0311988cc1c82fee0d48, Node 22.23.5. Workflow sem deploy; checkout/setup-node v5 para runtime Node 24, testes Node 22. Logs confirmam ausência do aviso de runtime Node 20; DEP0040 punycode ainda presente na preparação/finalização do setup-node v5. Não suprimir avisos.
Pendências: validação integral dos schemas e selos do Extractor, aceitação dos ZIPs originais, comparação executável 1.1/1.2, aprovação bilateral, proveniência/licenças, navegador, autorização Firebase e estratégia de persistência. Não publicar ZIPs nem relaxar bloqueios. PR #290 permanece rascunho.

## Auditoria 2.1 — 28/11/2026
- Contrato coerente com o código nos invariantes descritos, limitado ao diagnóstico.
- Lacunas: o leitor não recalcula a identidade lógica/legacy conforme rc1.js; hashes internos recalculados não demonstram autenticidade. Não valida a fonte/commit fixados, todos os schemas, selos ou motores. Escopos de registros fora do principal são segregados, não certificados. PF2e confere metadados internos, não direitos efetivos. Fixtures atuais não representam ZIPs originais nem cobrem todas as variantes de metadados PF2e. Não declarar homologação.
- Evidência: https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46151601608/job/140999225550
- PR #290 rascunho, sem merge. Nenhuma alteração de Firebase ou deploy.

## Etapa 2.2 — evidências de regressão (28/11/2026)
- Run 46152048309, job 141000587982: 34/34 aprovados, zero falhas e ignorados.
- Run 46152131474, job 141000845231, head 491da9fb425e4a5b9659e17cb2a3dcf5b915f0fc: 40/40 aprovados, zero falhas e ignorados. Seis casos adicionais PF2e confirmados.
- Recálculo RC1 e validação dos índices e perfis fixados implementados; não constituem autenticação independente dos blobs de origem.
- Validador offline tests/hub-extractor-structure.py e dez testes sintéticos tests/test_hub_extractor_structure.py; workflow integrado no commit a82c8eca757ad3563445a419d937c4fdbe442d3d, run 46152190874 consultado inicialmente na fila. Não declarar aprovação Python sem logs. Schemas internos do pacote não são âncora externa de confiança; cobertura dos arquivos opcionais e completude dos selos requerem conferência com ZIPs reais.
- DEP0040 punycode permanece na infraestrutura, sem falhas observadas na suíte JS. Nenhum deploy, merge ou autorização de importação.
- Etapa 3: testar localmente ZIPs originais 2.0.0 de D&D XPHB e PF2e Player Core (escopo certificado: ações básicas), mantendo arquivos protegidos fora do GitHub. Executar python3 tests/hub-extractor-structure.py <DND.zip> <PF2E.zip> em ambiente com jsonschema==4.25.1 e comparar com diagnóstico Hub. Não confundir aceitação estrutural com replay mecânico ou homologação Firebase. Roadmap fechado termina na etapa 6.

## Encerramento da etapa 2.2 e abertura da etapa 3 — 28/11/2026
Run 46152190874, job 141001033897, head a82c8eca757ad3563445a419d937c4fdbe442d3d: sucesso; 40/40 JavaScript e 10/10 Python, zero falhas ou ignorados; Python 0,040 s. Logs: https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46152190874/job/141001033897. Todas as etapas do job concluídas. DEP0040 punycode permanece como advertência externa não bloqueante; não suprimida. Encerrada 2.2 no escopo de implementação e regressão sintética. Não equivale a certificação de ZIP original: schemas internos não são âncora externa de confiança, cobertura de arquivos opcionais e completude dos selos precisam ser verificadas com exportações reais. Etapa 3 aberta: obter os dois ZIPs originais 2.0.0, registrar hash externo, rodar validador Python e diagnóstico JS no mesmo arquivo, confrontar contagens, escopos e pendências, sem publicar arquivos protegidos. Falhas seguem para etapa 3.1 já prevista. Sem Codex, merge, deploy ou autorização de importação. Encerramento definitivo na etapa 6, sem ampliar roadmap.
