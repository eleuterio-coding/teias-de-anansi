# Etapa 7 — persistência conjunta (laboratório PT-BR)

Registro bilateral: `persistencia-transacional-checkpoint.json`. Este checkpoint complementa, não substitui, os checkpoints anteriores.

## Evidências verificadas

- [Transação inicial — 80 estruturais, 5 HTTP, 4 SQLite, 4 Chromium remoto, 12 Chromium anterior](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46786372779).
- [Histórico, backup em disco, SIGKILL antes/depois de COMMIT, concorrência, autorização — 80 estruturais, 11 HTTP/SQLite, 5 de 6 Chromium remoto](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46786958389). Os dois testes novos de histórico/teclado e axe passaram. Auditoria axe: zero violações detectadas nos estados testados em 1440 e 390 px. Falha de atualização da Biblioteca preservada no registro, sem marcar a execução como aprovada.
- [Regressão 105/105](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46786958238).
- [Revalidação da correção das chaves React](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46787218006): pendente na criação deste registro.

## Limites e bloqueios

SQLite, backup e histórico são exclusivamente de laboratório. Não há adaptador de produção, login real, importação, publicação, aplicação de regras ou homologação. Auditoria de mutações confirmadas; não de todas as tentativas/leituras. Backup local, sem redundância externa e sem autenticação criptográfica. CAS global. A auditoria automatizada não certifica conformidade WCAG. Os 11 bloqueadores P0/P1 anteriores permanecem (6 parciais, 5 abertos). Política de fontes inalterada: somente livros originais fornecidos pelo usuário em português quando admitidos, nenhum SRD ou fonte substituta; nenhum livro real admitido até aqui. 25 módulos e contrato PT-BR preservados. Não houve Codex, merge, deploy ou mudança Firebase de produção.

Próximo passo no escopo existente: conferir o resultado da revalidação, consolidar eventual falha ou aprovação real e manter bloqueada a importação.
