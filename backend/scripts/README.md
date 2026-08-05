# Importador da planilha atual

Script para trazer os dados da planilha/Excel atual para o sistema, sem
perder o histórico de movimentações.

## 1. Instale as dependências (uma vez)

```bash
cd backend
pip install -r scripts/requirements-import.txt --break-system-packages
```

## 2. Ajuste o mapeamento de colunas

Abra `scripts/mapeamento_colunas.json` e troque o **valor** de cada campo
pelo nome exato da coluna na sua planilha. As **chaves** (lado esquerdo,
tipo `"patrimonio"`, `"responsavel_nome"`) não devem ser alteradas — são
os nomes internos que o script já sabe interpretar.

Exemplo: se na sua planilha a coluna de patrimônio se chama "Nº Patrimônio"
em vez de "Patrimônio", troque só isso:

```json
"patrimonio": "Nº Patrimônio",
```

O arquivo já vem com duas seções:
- `planilha_ativos` — aponta para a aba com os equipamentos.
- `planilha_movimentacoes` — aponta para a aba com o histórico (opcional;
  se sua planilha não tiver essa aba, o script pula essa parte e avisa).

Se sua planilha tiver os equipamentos espalhados em várias abas por tipo
(Desktops, Celulares, Headsets, etc.), rode o script uma vez por aba,
trocando o `"aba"` no JSON a cada execução (ou me peça que eu adapto o
script para ler várias abas de uma vez, se preferir).

## 3. Rode em modo de simulação primeiro (NÃO grava nada)

```bash
cd backend/scripts
python importar_planilha.py "/caminho/para/Planilha.xlsx"
```

Configure a variável `DATABASE_URL` antes, apontando para o banco (mesma
usada pelo backend):

```bash
export DATABASE_URL="postgresql://usuario:senha@localhost:5432/itassets"
python importar_planilha.py "/caminho/para/Planilha.xlsx"
```

O terminal mostra um resumo: quantos ativos seriam criados/atualizados,
quantas movimentações, e uma lista de avisos (linhas sem patrimônio,
tipos não reconhecidos, patrimônio de movimentação que não bate com
nenhum ativo, etc). **Revise os avisos com calma antes de gravar.**

## 4. Grave de verdade

Quando o resumo estiver correto:

```bash
python importar_planilha.py "/caminho/para/Planilha.xlsx" --commit
```

## Comportamento importante

- **Idempotente**: pode rodar o script quantas vezes quiser com a mesma
  planilha — ativos existentes (mesmo patrimônio) são atualizados, não
  duplicados; movimentações repetidas (mesmo ativo + tipo + data + dados)
  também são detectadas e ignoradas na segunda vez.
- **Cria automaticamente** Filiais, Locais, Setores e Pessoas que aparecem
  na planilha mas ainda não existem no sistema (por nome, ou por login
  quando disponível).
- **Datas da planilha são preservadas** no histórico — uma movimentação de
  2023 na planilha continua com data de 2023 no sistema, não vira "hoje".
- **Tipos e status em português livre são reconhecidos** ("Notebook",
  "Em uso", "Manutenção", etc.) — veja a lista completa dentro do script
  (`MAPA_TIPO_ATIVO`, `MAPA_STATUS_ATIVO`, `MAPA_TIPO_MOVIMENTACAO`). Valor
  não reconhecido gera aviso e usa um padrão razoável, sem travar a
  importação inteira.
