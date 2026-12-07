# Integração da mesa privada no Hub — recorte 1

Aproveita o fluxo de ficha → combate da mesa privada, dentro das rotas e do serviço HTTP experimental existentes. O catálogo privado permanece fora do repositório público. A montagem isolada usa exclusivamente fixtures sintéticas e conserva o layout global.

- Ficha: registro explícito de iniciativa, PV total e PV atual informados. A confirmação escreve apenas no rascunho; guardar no servidor continua sendo uma ação separada.
- Combate: o Mestre seleciona uma ficha persistida e sua revisão; pode copiar os valores informados para o editor, revisá-los e confirmar a inclusão. A mudança de revisão exige nova seleção. A troca de ficha limpa valores anteriores. Ausência ou inconsistência bloqueia a cópia, mas a inclusão manual continua disponível.
- Reutiliza o envelope de atributos informados, sem mudança de contrato ou de regras de autorização. A CA não foi transferida, pois o transporte atual não possui esse campo. Nenhum cálculo de mecânicas de livro, importação, produção ou publicação de dados reais.
- A interface é instalada apenas pela montagem remota isolada existente. Não modifica o bundle publicado em main nem configura Firebase real.

Testes: três novos casos de unidade no core de personagens e extensão do cenário de ponta a ponta ficha → combate → reinício. Resultados devem ser lidos no GitHub Actions do commit; não constituem homologação ou teste do Firebase real.

## Recorte 2 — decisão RC-03-08-20261204
Na rota remota existente de criação/fichas, etapa Escolhas, a decisão expressa do responsável (+2/+1 livres em dois atributos distintos, conjunto 03) é registrada como par de escolhas informadas no envelope existente, somente no perfil dnd5e/5.5e/2024. Validação estrutural no core utilizado pelo servidor; sem alteração de atributos, cálculo, acumulação, aplicação automática, importação ou homologação. A escolha é persistida pelo comando existente e pode ser removida em par. O código privado da prévia não estava acessível nesta retomada; esta integração restrita usa a decisão registrada, não reproduz a prévia nem presume os valores-base do conjunto 06. Dois casos unitários (incluindo 30 combinações) e um cenário Chromium foram adicionados; consultar CI antes de declarar aprovação.

## Recorte 3 — CA manual opcional
A ficha experimental permite registrar CA adjudicada (inteiro informado, sem limite mecânico presumido; limite técnico de magnitude 999999). A ausência mantém compatibilidade com fichas e eventos antigos. A cópia da revisão persistida preenche a CA no editor de combate e o Mestre confirma ou altera o valor. O transporte aceita CA opcional e conserva o valor como metadado exibido no resumo, inclusive após recuperação; não envia defesa ao motor legado, não calcula acertos nem modifica efeitos. A troca de sessão limpa o editor e seleção de combatente, evitando reaproveitar dados locais de outra sessão. Nenhuma mudança de autorização, versão do envelope, homologação, importação ou publicação. Testes de unidade e cenário Chromium ampliados; consultar CI do commit.

## Recorte 4 — conferência aritmética RC03
A etapa Escolhas contém prévia isolada das duas somas explicitamente decididas (30 pares ordenados distintos). Usa somente valores-base fictícios digitados, sem inferir o conjunto 06, orçamento, limites, elegibilidade ou bônus posteriores. Não modifica o rascunho, não persiste bases/resultados, não acumula 08 e não executa regra operacional. A seleção registrada continua persistível pelo fluxo original; a prévia é descartada ao trocar ficha ou escolha e após recarregar. Testes de unidade e Chromium verificam não mutação, todas as combinações, entradas inválidas e recuperação sem resultado de prévia. Não substitui a validação documental nem o oráculo privado.
