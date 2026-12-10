# Etapa 7 — persistência conjunta (laboratório PT-BR)

Registro bilateral: `persistencia-transacional-checkpoint.json`. Este checkpoint complementa, não substitui, os checkpoints anteriores.

## Evidências verificadas

- [Transação inicial — 80 estruturais, 5 HTTP, 4 SQLite, 4 Chromium remoto, 12 Chromium anterior](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46786372779).
- [Histórico, backup em disco, SIGKILL antes/depois de COMMIT, concorrência, autorização — 80 estruturais, 11 HTTP/SQLite, 5 de 6 Chromium remoto](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46786958389). Os dois testes novos de histórico/teclado e axe passaram. Auditoria axe: zero violações detectadas nos estados testados em 1440 e 390 px. Falha de atualização da Biblioteca preservada no registro, sem marcar a execução como aprovada.
- [Regressão 105/105](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46786958238).
- [Revalidação da correção das chaves React](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46787218006): concluída com sucesso; ver adendo de 02/12/2026.

## Limites e bloqueios

SQLite, backup e histórico são exclusivamente de laboratório. Não há adaptador de produção, login real, importação, publicação, aplicação de regras ou homologação. Auditoria de mutações confirmadas; não de todas as tentativas/leituras. Backup local, sem redundância externa e sem autenticação criptográfica. CAS global. A auditoria automatizada não certifica conformidade WCAG. Os 11 bloqueadores P0/P1 anteriores permanecem (6 parciais, 5 abertos). Política de fontes inalterada: somente livros originais fornecidos pelo usuário em português quando admitidos, nenhum SRD ou fonte substituta; nenhum livro real admitido até aqui. 25 módulos e contrato PT-BR preservados. Não houve Codex, merge, deploy ou mudança Firebase de produção.

A revalidação foi concluída no escopo experimental, sem modificar o código novamente. Importação permanece bloqueada.


## Adendo de revalidação — 02/12/2026

Commit de código efetivamente testado: `09e018b3ebf5ed936aee79078af5523e47f97ec4`.

| Suíte | Aprovados | Execução |
| --- | ---: | --- |
| Estruturais | 80/80 | 46787218006 |
| SQLite | 5/5 | 46787218006 |
| HTTP | 6/6 | 46787218006 |
| Chromium remoto | 6/6 | 46787218006 |
| Chromium anterior | 12/12 | 46787218006 |
| Regressão geral (67 JS, 10 Python, 24 emulador, 4 browser) | 105/105 | 46787217823 |
| Política de fontes | Aprovada | 46787217925 |

- [Revalidação final e logs](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46787218006/job/143140179359): todas as fases concluídas com sucesso, zero falhas ou testes ignorados.
- [Regressão geral na mesma revisão](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46787217823): três jobs concluídos com sucesso, contagens conferidas nos logs.
- [Proteção da política de fontes](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46787217925): admissão de livros pendente e importação bloqueada.
- Axe: listas de violações vazias em 1440 e 390 px, global e histórico, nos estados testados; sem certificação WCAG integral.
- O teste Chromium anteriormente reprovado passou, inclusive após revisão do catálogo. Os registros das execuções reprovadas permanecem no checkpoint. Não houve nova alteração funcional ou repetição desnecessária de testes.

**Parecer:** incremento de persistência transacional e histórico da Etapa 7 encerrado no escopo técnico experimental. Não implica encerramento de todos os bloqueadores nem homologação integral da Etapa 7. Permanecem 6 frentes parciais e 5 abertas, zero encerradas; nenhum livro real admitido. Os quatro arquivos históricos e a política de fontes permanecem byte a byte idênticos. O escopo não foi ampliado.
