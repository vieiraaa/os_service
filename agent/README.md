# Rodando o agente durante um atendimento (OS)

Se você está com o próprio equipamento em mãos (ex: fazendo a OS direto no
PC do usuário, ou na bancada), pode rodar o agente manualmente uma vez —
não precisa agendar tarefa nenhuma para isso. Ele envia os dados direto pra
API e os campos técnicos do ativo (processador, RAM, disco, IP, MAC, SO,
antivírus, etc.) são atualizados automaticamente.

## Passo a passo

1. Copie a pasta `agent/` (ou pelo menos o arquivo `Inventario-Agent.ps1`)
   para o computador, por exemplo via um pendrive ou AnyDesk.

2. Abra o PowerShell **como administrador** nesse computador.

3. Rode:

   ```powershell
   cd C:\caminho\onde\voce\copiou\o\agent
   .\Inventario-Agent.ps1 -Patrimonio "3201" -ApiUrl "https://sua-api.com" -AgentApiKey "sua-chave-do-agente"
   ```

   Troque:
   - `"3201"` pelo número de patrimônio do equipamento (o mesmo que está
     cadastrado no sistema — precisa já existir o cadastro do ativo).
   - `"https://sua-api.com"` pela URL do seu backend.
   - `"sua-chave-do-agente"` pelo valor de `AGENT_API_KEY` configurado no
     backend (arquivo `.env`).

4. O script mostra no final:
   ```
   Inventario enviado com sucesso para o patrimonio 3201.
   Usuario atual atualizado para: fulano.login
   ```

5. Volte para a tela da OS no sistema (`/ordens-servico/{id}`) e clique em
   **recarregar a página** — os campos técnicos do equipamento (processador,
   RAM, SO, IP, MAC, etc.) já vão aparecer preenchidos automaticamente na
   seção "Dados do equipamento", sem precisar digitar nada.

## Dica: deixe a chave salva como variável de ambiente

Para não digitar a chave toda vez, defina uma vez por sessão do PowerShell:

```powershell
$env:ITASSETS_AGENT_KEY = "sua-chave-do-agente"
.\Inventario-Agent.ps1 -Patrimonio "3201" -ApiUrl "https://sua-api.com"
```

(O script já lê `$env:ITASSETS_AGENT_KEY` como valor padrão do parâmetro
`-AgentApiKey`, então nesse caso você nem precisa passá-lo.)

## O que o agente NUNCA altera

Mesmo rodando manualmente, o agente nunca muda responsável, patrimônio,
filial, setor ou local — só dados técnicos e o "usuário atual" (login
detectado como logado na máquina no momento). Essas outras informações
continuam sendo controladas por quem está preenchendo a tela da OS ou a
tela de edição do ativo.
