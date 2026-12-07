# Integração da mesa privada no Hub — recorte 1

Aproveita o fluxo de ficha → combate da mesa privada, dentro das rotas e do serviço HTTP experimental existentes. O catálogo privado permanece fora do repositório público. A montagem isolada usa exclusivamente fixtures sintéticas e conserva o layout global.

- Ficha: registro explícito de iniciativa, PV total e PV atual informados. A confirmação escreve apenas no rascunho; guardar no servidor continua sendo uma ação separada.
- Combate: o Mestre seleciona uma ficha persistida e sua revisão; pode copiar os valores informados para o editor, revisá-los e confirmar a inclusão. A mudança de revisão exige nova seleção. A troca de ficha limpa valores anteriores. Ausência ou inconsistência bloqueia a cópia, mas a inclusão manual continua disponível.
- Reutiliza o envelope de atributos informados, sem mudança de contrato ou de regras de autorização. A CA não foi transferida, pois o transporte atual não possui esse campo. Nenhum cálculo de mecânicas de livro, importação, produção ou publicação de dados reais.
- A interface é instalada apenas pela montagem remota isolada existente. Não modifica o bundle publicado em main nem configura Firebase real.

Testes: três novos casos de unidade no core de personagens e extensão do cenário de ponta a ponta ficha → combate → reinício. Resultados devem ser lidos no GitHub Actions do commit; não constituem homologação ou teste do Firebase real.
