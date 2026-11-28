# Contrato inicial do Compêndio — hub-compendio/1.0

Estado: contrato de preparação estrutural do Hub, não homologado para integração com o RPG Extractor. Não autoriza importação nem publicação de livros.

## Envelope JSON
- schemaVersion: literal "hub-compendio/1.0".
- systems: lista de {id, name, edition}. Cada id representa uma combinação sistema/edição.
- publications: lista de {id, systemId, title, source, rights}. A publicação pertence a uma edição cadastrada; source e rights são declarações obrigatórias, não verificações de proveniência ou licença.
- records: lista de {id, systemId, publicationId, category, title, visibility, locator, data}. A publicação deve existir no mesmo sistema/edição. locator identifica a origem documental; data é um objeto JSON passivo, jamais código executado.

IDs: 1 a 128 caracteres ASCII minúsculos, dígitos, ponto, sublinhado e hífen; começar com letra ou dígito. Identidade do registro: (systemId, publicationId, category, id). Não misturar edições ou sobrescrever registros automaticamente.

Categorias: regras, classes, especies, magias, equipamentos, criaturas. Sistemas e Livros correspondem às listas systems e publications.

Visibilidade proposta: master (Mestre) ou shared (Jogador e Mestre). O atributo é uma declaração de dados, não uma autorização de acesso. O Firestore deve impor a política na fase de persistência; dados privados não podem ficar no GitHub público.

## Fluxo
Administração > Importação de JSONs ou Validação de dados. Selecionar JSON até 20 MiB. O navegador confere envelope, campos, categorias, vínculos, identidades duplicadas e visibilidade. Não envia, salva ou publica o arquivo. O resultado apresenta contagens ou até 100 erros. Importação permanece bloqueada inclusive com estrutura válida.

O contrato não aceita diretamente ZIPs ou manifestos do extrator. Será preciso mapear uma exportação autorizada e verificar proveniência, direitos, evidências, dependências e homologação antes de permitir armazenamento. Nenhum adaptador ou teste de interoperabilidade foi executado.

## Testes
Ver tests/compendio-1.0-results.json. Testes com fixtures isoladas em memória e conferências estáticas; não há homologação do navegador, Firebase ou conteúdo de RPG.


## Revisão 1.1 — Biblioteca multissistema e prévia diagnóstica

Estado: preparação local, sem homologação nem importação. O contrato 1.0 continua aceito sem alteração; 1.1 conserva os mesmos campos e invariantes de 1.0 e amplia a lista de categorias para as 18 áreas cadastradas: regras, classes, especies, magias, equipamentos, criaturas, antecedentes, armaduras, armas, bugigangas, comercio, ferramentas, idiomas, itens-magicos, maestrias, montarias-veiculos, subclasses, talentos. Identidades preservam sistema/edição, publicação, categoria e ID; não há mistura de edições, sobrescrita ou execução de conteúdo.

### Interface

Biblioteca > Sistemas apresenta os dois perfis reconhecidos, explicitamente não instalados. Cada rota de categoria e de livros apresenta estado não integrado e, para Mestre, acesso ao diagnóstico local. Administração > Importação de JSONs ou Validação de dados aceita JSON 1.0/1.1 até 20 MiB ou ZIP original do RPG Extractor 2.0.0 até 128 MiB (ZIP32 STORE, UTF-8, até 4096 entradas, sem compressão, comentários, extras ou caminhos perigosos). Arquivos ZIP recompactados não são suportados. O Mestre pode pesquisar a prévia por sistema/edição, publicação, categoria, título, ID e localizador, com 25 registros por página. A prévia fica em memória no componente, pode ser limpa e é descartada ao sair da página. Não há publicação, upload, armazenamento local persistente ou gravação Firestore; jogadores não recebem prévias. Sem alteração de autenticação, regras ou dados de produção.

### Formato efetivamente inspecionado no RPG Extractor

Fontes consultadas no repositório eleuterio-coding/rpg-extractor: CERTIFICACAO-2.0.md, index.html, pf2e-ui.js, multi-core.js, adapters/dnd5e.js, adapters/pf2e.js, homologation.js, rc1.js, rc3.js, rc4.js, tests/aceitacao_v2.py. Escopos de entrada reconhecidos: dnd5e-5etools / dnd5e / 5e-2024-revisada / XPHB; pf2e-foundry / pf2e / remaster / Pathfinder Player Core. Reconhecimento de perfil não comprova escopo integral, proveniência ou instalação no Hub.

- O leitor confere diretório central ZIP, cabeçalhos locais, caminhos, tamanhos, sobreposição, CRC32 e SHA-256 global de todos os arquivos declarados (proveniencia/hashes-sha256.json).
- Confere versão, bloqueio explícito de importação, escopo do manifesto multissistemas, coerência do diagnóstico RC4 com o manifesto e índices rc1/identidades.jsonl e multissistemas/identidades.jsonl.
- Confere vínculos 1:1 entre identidades e registros brutos exportados (registros.jsonl + dependencias/materializadas.jsonl para D&D; registros-nativos.jsonl para PF2e), hashes canônicos de conteúdo e revisão e localizadores D&D. Mantém IDs lógicos, revisão, fonte, partição, estabilidade e localizadores na prévia; título usa name do registro conferido quando presente.
- Mapeia apenas tipos nativos explícitos reconhecidos em categorias consultivas. Tipos ambíguos (por exemplo item genérico), auxiliares, dependências e registros fora do escopo principal são segregados, não promovidos a registros publicados. A prévia não executa componentes, RuleElements, modificadores, regras ou dependências.
- Não considera um plano RC4 simulado autorização de importação. O resultado importAllowed permanece false em todos os caminhos. O leitor não é a suíte de certificação do extrator: não reexecuta todos os schemas, selos de camada, motores, dependências ou auditoria documental. SHA-256 do próprio pacote comprova coerência interna, não autenticidade, direitos, licença ou completude.
- O contrato estrutural Hub 1.1 ainda não é contrato oficial de interoperabilidade. O armazenamento, autorização Firestore, versionamento de publicação e homologação independente exigem etapa posterior.

### Testes

27 verificações executadas sobre código publicado: JSON 1.0/1.1, filtros, perfis, geração de ZIP com a função original de multi-core.js, leitura positiva de fixtures sintéticas D&D/PF2e, corrupção, caminhos, duplicidade, hashes, bloqueios e verificações estáticas de layout e papéis. SHA-256 calculado por implementação independente em JS verificada pelos vetores padrão vazio e abc; WebCrypto no navegador não foi executado. Relatório tests/hub-library-1.1-results.json. Nenhum ZIP real dos livros está disponível nesta conversa; a aceitação com os dois pacotes originais permanece pendente. Não houve teste autenticado em produção nem inspeção das regras do Firestore. Não declarar compatibilidade integral ou liberar importação antes dessas etapas.
