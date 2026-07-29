<#
.SYNOPSIS
    Registra a execucao diaria automatica do agente de inventario no
    Agendador de Tarefas do Windows.

.EXAMPLE
    .\Registrar-Tarefa.ps1 -Patrimonio "3201" -ApiUrl "https://api.seudominio.com.br" -AgentApiKey "sua-chave"
#>

param(
    [Parameter(Mandatory = $true)]
    [string]$Patrimonio,

    [Parameter(Mandatory = $true)]
    [string]$ApiUrl,

    [Parameter(Mandatory = $true)]
    [string]$AgentApiKey,

    [string]$ScriptPath = "$PSScriptRoot\Inventario-Agent.ps1",

    [string]$Horario = "08:00"
)

$acao = New-ScheduledTaskAction -Execute "powershell.exe" `
    -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$ScriptPath`" -Patrimonio `"$Patrimonio`" -ApiUrl `"$ApiUrl`" -AgentApiKey `"$AgentApiKey`""

$gatilho = New-ScheduledTaskTrigger -Daily -At $Horario

Register-ScheduledTask -TaskName "ITAssets-InventarioAgente" `
    -Action $acao -Trigger $gatilho -RunLevel Highest `
    -Description "Envia inventario de hardware/software para o Sistema de Gestao de Ativos de TI" `
    -Force

Write-Host "Tarefa agendada 'ITAssets-InventarioAgente' criada com sucesso (execucao diaria as $Horario)."
