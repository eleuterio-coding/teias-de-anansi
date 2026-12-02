# Etapa 7 — Auditoria remanescente e rastreabilidade relacional — 02/12/2026

Checkpoint bilateral: `rastreabilidade-relacoes-checkpoint.json`. Complementa os checkpoints históricos, sem alterá-los.

## Caminho mínimo do roadmap
Admissão privada do Livro do Jogador PT-BR e especificação integral (Regras da Casa conforme recorte) continua prioritária. Três documentos localizados; a materialização dos originais foi recusada pela integração em todos os três casos. Nenhum hash documental, idioma, edição, páginas ou direitos comprovados; nenhuma fonte admitida. Não utilizar SRD, fonte substituta ou conteúdo de memória.

Avanço paralelo delimitado ao critério já existente de relações entre pacotes/revisões do contrato e consulta de inconsistências. Histórico experimental passou a mostrar, para cada ocorrência da revisão de origem, a geração e o digest do pacote, revisão do alvo naquele pacote e revisão ativa, distinguindo coincidência, divergência, ausência e pendência documental. Não muda contrato, identidade, armazenamento ou política de seleção normativa. A interface existente exibe o novo registro em detalhes JSON. Nenhuma pendência promovida automaticamente.

## Evidências
Commit de código: `9aa237d62eccd96e72a023e265ff0ad7bfe51f44`.
- [Interface persistente](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46888831123/job/143487078153): 82/82 estruturais (dois testes novos), 5/5 SQLite, 7/7 HTTP (um novo), 6/6 Chromium remoto, 12/12 Chromium anterior; zero falhas/ignorados. Axe 390/1440 px: nenhuma violação nos estados testados, não certificação integral.
- [Biblioteca](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46888831061): 12/12 store, 3/3 Chromium.
- [Fichas](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46888830947): 23/23 estruturais, 6/6 Chromium.
- [Regressão geral](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46888844022): 105/105 (67 JS, 10 Python, 24 emulador, 4 browser); [execução adicional](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46888830906) também aprovada. Não somar suítes sobrepostas.
- [Política de fontes](https://github.com/eleuterio-coding/teias-de-anansi/actions/runs/46888830903): aprovada, admissão pendente e importação bloqueada.
- Os 19 arquivos de contratos/checkpoints/política preexistentes são idênticos entre os repositórios; taxonomia de 25 módulos preservada.

## Matriz atual (sem reclassificação)
| Prioridade | Frente | Estado | Dependência remanescente |
| --- | --- | --- | --- |
| P0 | Autenticação e autorização por vínculos reais | parcial | Visibilidade expressamente aprovada e teste de vínculos reais em homologação. |
| P0 | Regras efetivas de backend | parcial | Revisão efetiva, autorização do escritor, IAM/Storage aplicáveis, ambiente autorizado. |
| P0 | Proveniência externa e direitos | aberto | Bytes, hash, idioma, edição, páginas, direitos do recorte. |
| P0 | Contrato bilateral oficial | parcial | Especificação integral, exportação nativa real, tipos/semântica das relações, aceite formal. |
| P0 | Testes independentes das regras oficiais | aberto | Oráculos independentes confrontados com páginas e operação real a liberar. |
| P0 | Ponte confiável diagnóstico–persistência | parcial | Admissão independente, escritor autorizado, homologação privada; sem confiança em flags do cliente. |
| P0 | Adaptador de produção/escritor confiável | aberto | Backend confiável e políticas efetivas em homologação autorizada. |
| P1 | Consulta persistente de registros reais | parcial | Registros reais admitidos, teste com identidades e vínculos reais. |
| P1 | Categorização, pesquisa, filtros, apresentação e inconsistências | parcial | Confrontar especificação integral, campos reais e auditoria visual/acessibilidade do recorte. |
| P1 | Fidelidade documental e execução mecânica | aberto | Extração, dependências/exceções e oráculos revisados. |
| P1 | Mapeamento conservador XDMG (histórico) | aberto | Apenas se Livro do Mestre original admitido e necessário ao recorte; não pré-requisito do piloto consultivo. |

Incremento focal aprovado apenas em laboratório. Todos os bloqueadores preservados (6 parciais, 5 abertos, 0 encerrados). Não há novos recursos de produção nem homologação. Próxima prioridade efetiva: obter os originais por meio autorizado, verificar edição PT-BR, direitos e delimitar o piloto consultivo; autorização real de backend exige ambiente aprovado. Não abrir novo roadmap para contornar dependências. Sem Codex, merge, deploy, importação ou alteração no Firebase de produção.
