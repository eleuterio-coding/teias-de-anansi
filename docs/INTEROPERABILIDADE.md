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

## Etapa 3 — aceitação dos quatro ZIPs originais de D&D (28/11/2026)
Escopo definitivo deste ciclo: D&D 5e revisão 2024 exclusivamente; XGE permanece com edição não confirmada, fora de homologação 2024. Código existente de outros sistemas preservado sem novos requisitos de aceitação. Não ampliar roadmap (encerra na etapa 6).
Execução local nos ZIPs fornecidos, sem publicar conteúdo ou alterar arquivos. Código do head cd518f7029f53ac1611aecdd25bd973868aedfbc reproduzido localmente e verificado por git hash-object: assets/hub-library.js 456085c8a027c2b39a05f1c667e7cbdb8a20c440; assets/compendio-contract.js 8d0f7948f8ae4e9e209bfcc443c2f7bf9914000e; tests/hub-extractor-structure.py 2e004c39494e30989b5611201dbc121bbd793f34. Node 22.16.0, jsonschema 4.26.0 (CI usa 4.25.1). Nenhum replay de motor ou navegador nesta execução.

| Pacote | SHA-256 externo | Arquivos | Identidades RC1 | Python | JS |
|---|---|---:|---:|---|---|
| XPHB | 1eba2947510d92bccc2aca8df67beb7d22bdfb4bf8fae8a0445b6531fe5ba5bd | 219 | 4351 | aprovado | aceito, 736 candidatos / 3615 segregados |
| XDMG | 644a853415fdc9562a9109da855605895c011517655c52165bffd13621815a97 | 198 | 2741 | aprovado | escopo não reconhecido |
| XMM | 4c5a1bef125333fff994e222e0be733d7632a560cade22e006957c3fca32ad97 | 172 | 1908 | aprovado | escopo não reconhecido |
| XGE | aa2260fcb45a1176337e66223db1dc1fd0b4736e45a9933311fab0aff92dcfa5 | 191 | 1083 | rejeitado: failed or unexecuted: testes/casos.jsonl | escopo não reconhecido |

Todos: CRC sem erros, ZIP STORE/UTF-8, versão 2.0.0, plano bloqueado, integração bloqueada; global SHA-256 e seis selos conferidos pelo Python antes de checar casos; no XGE, 1812 casos aprovados e 3 não executados em testes/casos.jsonl. Python nos três aprovados: XPHB 68 schemas, 45512 instâncias, 1259 componentes; XDMG 68 schemas, 55337 instâncias, 2547 componentes; XMM 68 schemas, 59384 instâncias, 3201 componentes. Instâncias somadas: 160233, sem deduplicação. JS XPHB verificou 218 hashes e 4351 identidades vinculadas. Nos demais a leitura ZIP e hash global antecedem a rejeição de escopo; não inferir aprovação de identidades JS. Os hashes de arquivo não comprovam autenticidade de fonte. Nenhum pacote oficialmente importável.

Decisão: etapa 3 de diagnóstico dos originais concluída com incompatibilidades, não homologada. Etapa 3.1 já prevista: adicionar perfis explicitamente verificados XDMG/XMM ao diagnóstico, executar regressões e revalidar os mesmos ZIPs; manter XGE segregado e edição não confirmada, sem converter ou promover três casos não executados. Não relaxar bloqueios ou promover a execução mecânica. Sem Codex, merge, deploy, Firebase ou publicação de ZIPs. PR #290 permanece em auditoria.

## Encerramento da etapa 3.1 — 28/11/2026
Escopo vigente: D&D 5e revisão 2024, XPHB/XDMG/XMM. XGE explicitamente segregado, inclusive se declarar edição 2024. Preservados código e testes anteriores, sem ampliar escopo. Alterações: 35b03ce9ad52fc108932c03ad1a29bfa5a063e79 (perfis), e9bfb89d5e0ba53088c4e1624c75324eef193135 (sete testes).
Reexecução local nos quatro ZIPs originais, SHA-256 externos idênticos aos da etapa 3. Node 22.16.0; blobs conferidos via git hash-object: hub-library.js ea9556653d4a8739716b7cba09a48ae92e3715f3, compendio-contract.js 8d0f7948f8ae4e9e209bfcc443c2f7bf9914000e, hub-extractor-structure.py 2e004c39494e30989b5611201dbc121bbd793f34.

| Pacote | Python | JavaScript | Candidatos | Segregados | Hashes internos |
|---|---|---|---:|---:|---:|
| XPHB | aprovado (45512 instâncias) | aceito | 736 | 3615 | 218 |
| XDMG | aprovado (55337 instâncias) | aceito | 3 | 2738 | 197 |
| XMM | aprovado (59384 instâncias) | aceito | 518 | 1390 | 171 |
| XGE | rejeitado: casos não executados/aprovados | rejeitado: escopo segregado | — | — | — |

Totais dos três aceitos: 9000 identidades (1257 candidatos, 7743 segregados), sem deduplicação entre pacotes. 160233 instâncias de schemas, seis selos por pacote. Todos os planos bloqueados; zero registros importados. XGE não foi promovido, nem seus casos alterados. Candidatos são prévias consultivas, não conteúdo homologado; a classificação conservadora do XDMG limita a prévia a três candidatos. Não ampliar mapeamento sem evidência. Sem replay mecânico, navegador, verificação externa de direitos ou Firebase.
CI run 46153722652, job 141005674936, head e9bfb89d5e0ba53088c4e1624c75324eef193135: 47/47 JavaScript e 10/10 Python (57/57), zero falhas, zero ignorados; Python 0,076 s. https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46153722652/job/141005674936. DEP0040 externo permanece não bloqueante.
Etapa 3.1 encerrada no escopo diagnóstico. Etapa 4: integração segura com Firebase, condicionada a verificar regras, autorizações, direitos e estratégia de persistência sem liberar importação. Não houve merge, deploy, Codex, alteração Firebase ou publicação de ZIPs. Roadmap fechado termina na etapa 6.
