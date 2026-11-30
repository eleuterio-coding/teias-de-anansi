# Biblioteca 2.0 — execução acelerada isolada
Aprovado pelo responsável em 28/11/2026: macroetapas 1 e 2, sem merge, deploy, importação ou alterações reais. Base 531342de40a3cb4a346d1873d5febeccf4d592b0; auditoria histórica 18771cca667a24ea8ae8da2e1c91d3e9ac03e65c, PR #290 preservado. Escopo D&D revisão 2024 XPHB/XDMG/XMM; XGE/TCE excluídos. Repositório público: não anexar ZIPs, dados pessoais, regras protegidas ou credenciais.

## Macroetapa 1 — fundamentos
- O1: AGENTS.md e hub-home-data.js exigem sessão verificada, memberships e ownership para Mestre. O bundle hx já verifica perfil e vínculos; isso não comprova backend. Modelo de autorização isolado proposto: negar por padrão; Mestre e Jogador autenticados, vínculos ativos e papel confirmado; Jogador só shared e campanha autorizada. Nenhum vínculo novo de produção. Regras efetivas não estão no repositório; solicitar texto atual sem credenciais, confrontar matches sobrepostos (OR), testar negações, revogação, listagem, enumeração e escrita. O modelo sintético NÃO representa o schema real.
- O2: hashes/commit de origem e licença declarada não bastam; exigir fonte/revisão verificável, prova externa de licença ou autorização, direitos de armazenamento e disponibilização por registro, política de revogação. Nenhuma licença presumida para XPHB/XDMG/XMM. Fixture original sintética apenas. Não publicar livros.
- O3: candidato de contrato, não oficial bilateral: manter hub-extractor-diagnostic/1.0 e compendio/1.0/1.1 intactos. Protocolo operacional futuro exige identificador de perfil, revisão de schema fixada externamente, SHA-256 externo calculado sobre bytes, identidade lógica e revisão RC1, proveniência verificável, dependências segregadas, política de visibilidade decidida por autorização confiável, validação independente e decisão explícita. Não mudar estados bloqueados do Extractor 2.0.0. Aceite bilateral pendente; nenhuma alteração no Extractor.
- O4: reutilizar testes 51 JS, 10 Python, 14 emulador e 4 navegador sem recontar resultados antes do CI. A suíte Python valida schemas internos, não é homologação independente de origem/motor. Para cada publicação obter fonte autorizada, oráculos independentes e reexecutar casos. XDMG: 3 candidatos de 2741 identidades, revisar tipos nativos, dependências e contexto documental; não ampliar categoria item genérica nem assumir que segregados são importáveis. Sem ZIPs originais nesta sessão, sem revisão de conteúdo.

## Macroetapa 2 — primeiros componentes isolados
- Reuso seletivo de oito arquivos de auditoria (prototipo diagnóstico e suítes), workflow novo restrito à branch dev/biblioteca-2.0 sem deploy.
- library-operational/diagnostic-bridge.mjs: recomputa diagnóstico do ZIP em memória a partir dos bytes e digest externo, projeta exclusivamente hashes de metadados com visibilidade master, mantém importAllowed false; não grava. Limite do snapshot de 600000 bytes, não representa importador de conteúdo. Teste positivo com ZIP sintético adicionado (aguarda logs); pacote real autorizado pendente.
- library-operational/fixture-catalog.mjs: modelo puro de consulta de fixtures, filtros, paginação, negação por papel/vínculo e inconsistências. Não é proteção de backend; não conectar à interface nem aceitar access do cliente em produção. Não tem persistência operacional real; não representa política de campanha já aprovada.
- O5–O7 pendentes: selecionar escritor confiável (Pages é estático), projeto isolado autorizado, regra efetiva, integração com backend, modelo de autorização oficial, conteúdo autorizado, índices, apresentação no layout global, validação integrada. Nunca usar credenciais no cliente. Nenhum P0/P1 encerrado; O8 não autorizado. Estado importAllowed:false.

## Aprovação
Regras reais e direitos são bloqueadores externos, contrato bilateral necessita decisão expressa. Após o CI verificar os logs e registrar resultados; não presumir êxito. Sem merge, deploy, alteração Firebase, alteração do layout ou importação.

## Ampliação isolada
- Testes de ZIP sintético real em bytes: SHA-256 externo, segregação, metadados e rejeição PF2e/adulteração. Não é replay mecânico.
- operational-fixture.rules e operational-fixture.test.mjs: modelo de backend apenas emulador, com coleções fixtureProfiles/fixtureCampaigns, ownership, vínculo, consulta limitada e negação de escrita/listagem não autorizada. Fixtures criadas com bypass de testes. Não é schema, regra ou adaptador real. Não publicar. Resultados ainda sujeitos ao CI.

## Evidência CI e ponto de interrupção — 28/11/2026
- Commit d7e7a4a8a10c036d358f2d9e4e7cba1100941f37: run 46163281323, jobs 141035138409 (64/64 JS e 10/10 Python), 141035138764 (14/14 TAP emulador), 141035138714 (4/4 Chromium); 92/92, zero falhas, ignorados e cancelados. https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46163281323
- Commit 987e1bfab73838030f5cd29065d600c1dad01bcf: run 46163351022, jobs 141035357849 (67/67 JS e 10/10 Python), 141035358126 (15/15 TAP emulador), 141035358170 (4/4 Chromium); 96/96, zero falhas, ignorados e cancelados. Logs dos três jobs consultados. https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46163351022
- Confirmados nominalmente os três casos da ponte ZIP: digest externo calculado a partir dos bytes, segregação e projeção somente de metadados; rejeição PF2e e selo divergente. Novo teste integrado Firestore confirma acesso a registros sintéticos persistidos, consulta limitada/paginada, ownership e vínculo, negação de escrita e elevação, revogação. Projeto demo-hub-library, fixtures e sessões isoladas. 17 resultados novos frente aos 79 históricos. Não são 96 verificações independentes de conteúdo nem testes no backend real.
- Alternativa de direitos verificável: https://www.dndbeyond.com/srd e https://www.dndbeyond.com/creator-faq descrevem SRD 5.2.1 sob CC BY 4.0, com atribuição. O SRD não concede licença sobre os três livros integrais, nem prova que os registros do espelho de origem sejam equivalentes. Para usar esse recorte, requer escolha expressa do responsável, comparação por registro com fonte oficial e rastreabilidade; não modificar escopo ou arquivos do Extractor nesta fase.
- Bloqueio externo real: texto atual das regras Firestore e estrutura de vínculos sem dados identificáveis; prova de direitos de utilização por escopo e acesso a conteúdo autorizado fora do repositório público; aceite formal bilateral e testes independentes com fontes/oráculos. Não há backend confiável escolhido nem autorização de produção. Macroetapas 1 e 2 parciais; nenhuma concluída, todos os P0/P1 preservados, importAllowed false. Retomar quando as evidências estiverem disponíveis. Main 531342de40a3cb4a346d1873d5febeccf4d592b0 e PR #290 (head 18771cca667a24ea8ae8da2e1c91d3e9ac03e65c) conferidos intactos, PR #291 aberto em rascunho, sem merge. Alteração a seguir exclusivamente documental, não é nova validação de código. Nenhum deploy, importação, acesso Firebase real ou alteração do RPG Extractor.

## O1 — Coleta de regras e vínculos concluída com ressalvas
Relatório sanitizado: [BIBLIOTECA-2.0-O1-SEGURANCA.md](BIBLIOTECA-2.0-O1-SEGURANCA.md). Regras fornecidas pelo responsável e amostras reais de perfis, vínculos e campanha analisadas; revisão publicada não confirmada diretamente. Protótipo de regras de acesso ajustado a chave campanha_email, UID legado do Jogador sob condições, alias de login, perfil, vínculo ativo e ownership conservador. CI run 46166850536, head ec98206e27547b1d22e17afdb9616ee7500c997b, 105/105 resultados (67 JS + 10 Python + 24 emulador incluindo subtestes + 4 Chromium), três jobs aprovados, zero falhas, ignorados e cancelados. Coleta 5/5 concluída, P0.01/P0.02 continuam abertos para homologação; nenhuma alteração Firebase, produção ou Extractor. Política de visibilidade global/campanha, direitos de uso, contrato bilateral e testes oficiais permanecem pendentes. Sem importar ou liberar bloqueios. Esta atualização documental não representa nova validação funcional.

## O2 — Proveniência e direitos: avaliação documental
Relatório [BIBLIOTECA-2.0-O2-DIREITOS.md](BIBLIOTECA-2.0-O2-DIREITOS.md). Fonte técnica D&D fixada, MIT do software verificada na revisão de origem, mas sem comprovação de direitos sobre livros comerciais. SRD 5.2.1 oficial CC BY 4.0 é recorte recomendado sujeito a aprovação e verificação por registro/campo. Hub privado não autoriza reprodução integral automaticamente. P0.03 permanece aberto; zero registros com autorização individual verificada. Escopo diagnóstico e todos os bloqueadores preservados, sem alteração de código/produção/Extractor. Não liberar importação. Última validação funcional de referência 105/105; alteração documental.

## Recorte SRD aprovado
Ver [BIBLIOTECA-2.0-SRD.md](BIBLIOTECA-2.0-SRD.md). Inventário inicial por seção, contrato candidato isolado e testes independentes em preparação. Fonte ainda sem hash fixado até evidência CI. XPHB/XDMG/XMM diagnósticos, P0/P1 abertos, importação bloqueada.

Fonte SRD recuperada no run 46167807533 (job 141049144875), digest fixado; 58 casos de oráculo numérico preparados, aguardando nova execução. Ver relatório SRD.

## Resultado SRD — fonte fixada e piloto aprovado
CI run 46167893761, head 61a10d7499c874c6374e6c2f29d7c5e893a1fc3f: 185/185 resultados, 4 jobs aprovados; SHA-256 da fonte oficial confirmado com pin e marcadores documentais. Relatório [BIBLIOTECA-2.0-SRD.md](BIBLIOTECA-2.0-SRD.md). O2–O4 parcialmente resolvidos; inventário granular, revisão por campo, contrato bilateral, replay independente do Extractor e demais requisitos operacionais ainda pendentes. Nenhum bloqueador integralmente encerrado e nenhuma importação. Alteração exclusivamente documental.

## Integração SRD com Extractor
Ver [BIBLIOTECA-2.0-SRD-INTEGRACAO.md](BIBLIOTECA-2.0-SRD-INTEGRACAO.md). Adaptador separado, inventário textual granular e piloto de duas tabelas; CI cruzado com commit fixo. Gates continuam bloqueados.

## Resultado piloto cruzado SRD
191/191 resultados no Hub (185 regressão + 6 novos) e 29/29 no Extractor, conferências reais do PDF e ZIP separadas. Inventário textual: 364 páginas, 20.768 blocos, 44.428 linhas, 244.245 palavras, 3 substituições XML declaradas. 2 registros, 70 valores numéricos confrontados ao oráculo manual; contrato candidato bilateral, não oficial. Ver relatório [SRD-INTEGRACAO](BIBLIOTECA-2.0-SRD-INTEGRACAO.md). Revisão visual e semântica integral, produção e todos os gates permanecem pendentes. Nenhuma importação.

## Ampliação M01–M10
Ver [relatório e checkpoint](BIBLIOTECA-2.0-SRD-MODULOS.md). 203/203 resultados Hub, 40/40 Extractor, 15 casos mecânicos sobre extração real, 32 campos selecionados + 22 de amostra do catálogo conferidos. 2.846 unidades candidatas, sem homologação integral. Todos os bloqueadores preservados.

## Estruturação semântica e mecânica M01–M10
Ver [relatório](BIBLIOTECA-2.0-SRD-SEMANTICA.md). 2.846 candidatos preservados, 3.650 campos, 2.979 sinais, 1.537 expressões, 119 referências e 25 colisões ainda em revisão; 4.611 cálculos aprovados, 22 amostras e 330 pares nome/página após alias pontual verificado. 214/214 Hub e 46/46 Extractor. Homologação e importação bloqueadas.

## Normalização por categoria SRD
[Relatório](BIBLIOTECA-2.0-SRD-CATEGORIAS.md): 648 registros candidatos especializados, 6.750 campos, 826 referências, 2.198 restantes. Quatro antecedentes revisados no recorte de consulta; 48 casos de escolha de atributos, 2 médias de HP; magias e criaturas parciais. Todos os bloqueadores não resolvidos preservados; importação bloqueada.

## Categorias prioritárias
[Relatório](BIBLIOTECA-2.0-SRD-PRIORIDADES.md): 191 registros, 240 linhas de progressão, 133 linhas de equipamento confrontadas, 50 relações e 19 casos mecânicos de referência. Suítes reexecutadas 208/208 Hub e 43/43 Extractor. Homologação integral pendente; importação bloqueada.

## Integração funcional experimental SRD
[Relatório](BIBLIOTECA-2.0-SRD-FUNCIONAL.md): projeção revisada, criação parcial e integração em memória com S.change do Organizador. 15/15 testes Hub, 14/14 Extractor, 164/164 verificações do motor. Regras da Casa segregadas, efeitos pendentes e importação bloqueados. Sem integração de interface, Firebase ou produção.

## Interface experimental SRD
[Relatório](BIBLIOTECA-2.0-SRD-INTERFACE.md): montagem offline com layout global e rotas protegidas, 6/6 testes Chromium e 185/185 verificações de regressão. Sem site publicado, sessão real, persistência ou importação. Bloqueadores preservados.

## Parecer consolidado de prontidão — 30/11/2026
[Auditoria de prontidão](BIBLIOTECA-2.0-PRONTIDAO.md): aprovação experimental com ressalvas; nenhum P0/P1 integralmente encerrado. Roadmap restante O1–O4, O5–O7 e O8 separado. Sem importação.
