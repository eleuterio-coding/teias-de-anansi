# Etapa 19.7–19.9 — Matriz conservadora de decisão taxonômica

Registro agregado, sem texto, nomes, localizadores históricos ou arquivos privados dos seis ZIPs personalizados.

## Contas fechadas

- 4.403 entidades candidatas originais = 4.191 candidatas consultivas + 47 definições auxiliares + 165 residuais no checkpoint 19.6.
- Das 165, seis propostas M16 de reimpressão explícita já estavam comprovadas no checkpoint anterior, mas não homologadas.
- Os 159 remanescentes foram examinados individualmente: 119 com natureza documental previamente identificada e 40 nesta auditoria.
- 0 novas promoções modulares, 0 importações, 0 homologações, 0 gravações, 0 publicações.
- Cinco sugestões estruturais adicionais mantidas em revisão (quatro para M16; uma para M15).

## Critérios faltantes para classificação normativa/consultiva estável

| Grupo | Qtde. | Evidência comprovada | Lacuna de decisão antes de mapear um módulo |
| --- | ---: | --- | --- |
| Gemas e objetos de arte | 102 | Tipo auxiliar interno, fonte, valor inteiro positivo, âncora | Valor de tesouro não equivale, sozinho, à categoria M14 Comércio e Despesas, nem a item de inventário; exige critério taxonômico bilateral para mercadoria/tesouro. |
| Munições | 11 | Tipo interno de munição, fonte, localizador | Decidir se a representação pertence a M10 Armas, M11 Equipamentos ou relação com ambos; não presumir armamento por valor. |
| Explosivos | 6 | Tipo interno de explosivo, fonte, localizador | Diferenciar equipamento consumível, arma e efeito mecânico; evitar execução de ataques por metadados. |
| Recompensas sobrenaturais | 19 | Categoria histórica reward; subtipo explícito | A taxonomia não define herança inequívoca de recompensas para M16, M23 ou M01; documentar contrato antes de mapear. |
| Outra recompensa | 1 | Categoria e subtipo histórico explícitos | Sem classificação por palavra-chave ou suposição narrativa. |
| Objetos de tipo SW | 10 | `objectType`, CA e PV, fonte e âncora | Um objeto com estatísticas não é automaticamente M08 Monstros ou M10 Armas; exige categoria de objeto e relação própria. |
| Objetos ligados a subclasse | 3 | Referência interna única a `subclassFeature` validada no mesmo pacote | O vínculo com M03 não promove o próprio objeto a M03; exige contrato de relação e destino. |
| Itens com indicadores mágicos | 4 | Marcadores explícitos de raridade/tier; uma raridade inclui literal mágico | Quatro propostas M16 somente; preservar distinção entre evidência consultiva e homologação. |
| Tabela de bugigangas | 1 | Marcadores internos TT e tabela d8 | Uma proposta M15 somente; verificar papel de tabela versus item. |
| Arma com origem funcional ambígua | 1 | Tipo interno de arma, categoria e dano | Sem prova de ser equipamento independente de característica/habilidade; não promover a M10. |
| Tabela narrativa | 1 | Colunas e vinte linhas declaradas | Não há destino modular inequívoco nem regra executável derivável da tabela. |

## Gates técnicos ainda abertos

1. Recuperar e confrontar o manifesto privado histórico SHA-256 do preflight 19.2. A correspondência entre os seis ZIPs atuais e o checkpoint privado de 10/12/2026 **não comprova** correspondência com o preflight histórico.
2. Formalizar critérios de domínio para tesouro, recompensa, objetos e tabelas, sem criar módulos por inferência.
3. Verificar vínculos e admissibilidade por recorte e edição antes de propor novas classificações estáveis.
4. Validar os dados de integração e a política de acesso em ambiente isolado; testes sintéticos não homologam fonte ou Firebase reais.
5. Preservar os 47 auxiliares, 44 refinamentos 19.6, seis reimpressões conservadoras e o bloqueio RC4.
6. Submeter resultados à revisão O8; O9 continua etapa final condicionada a todos os gates, testes, privacidade e **autorização expressa do responsável**, sem publicação automática.

### Evidências

- Código: `library-operational/livros/auditar_40_residuais_privados.py`, `auditar_tesouros_valorados_privados.py`, `auditar_municoes_explosivos_privados.py`.
- Testes sintéticos: `library-operational/livros/test_*privad*.py` e GitHub Actions `private-consultation-projection.yml`.
- Checkpoint agregado: `etapa19-7-19-9-auditoria-159-checkpoint.json`.
- Inventários individuais com âncoras verificadas ficam apenas em arquivo privado externo ao GitHub.

Essa matriz apresenta razões de bloqueio — não é homologação, mudança de taxonomia nem autorização de importar, executar ou publicar.
