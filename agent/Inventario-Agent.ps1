<#
.SYNOPSIS
    Agente de inventario automatico - Sistema de Gestao de Ativos de TI

.DESCRIPTION
    Coleta dados de hardware/software da maquina Windows e envia para a API
    via HTTPS. NUNCA altera responsavel, patrimonio, filial, setor ou local
    do ativo - esses campos sao geridos exclusivamente pelo sistema de
    Gestao de Ativos. O agente atualiza apenas dados tecnicos e o campo
    "usuario atual" (quem esta logado na maquina agora).

.NOTES
    Requer que o ativo ja esteja cadastrado no sistema com o numero de
    patrimonio informado abaixo (etiqueta fisica no equipamento).
    Execucao recomendada: Agendador de Tarefas do Windows, diariamente,
    com uma conta de servico com permissao de leitura no WMI/CIM.
#>

param(
    [Parameter(Mandatory = $true)]
    [string]$Patrimonio,

    [string]$ApiUrl = "https://api.seudominio.com.br",

    [string]$AgentApiKey = $env:ITASSETS_AGENT_KEY
)

$ErrorActionPreference = "Stop"

function Get-DiscoInfo {
    $discos = Get-CimInstance Win32_DiskDrive
    if ($discos.Count -eq 0) { return @{ capacidade = $null; tipo = $null } }
    $principal = $discos | Sort-Object Size -Descending | Select-Object -First 1
    $capacidadeGb = [math]::Round($principal.Size / 1GB, 0)

    $tipo = "HDD"
    try {
        $physicalDisk = Get-PhysicalDisk -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($physicalDisk -and $physicalDisk.MediaType) { $tipo = $physicalDisk.MediaType }
    } catch { }

    return @{ capacidade = "$capacidadeGb GB"; tipo = $tipo }
}

function Get-AntivirusInfo {
    try {
        $av = Get-CimInstance -Namespace "root/SecurityCenter2" -ClassName AntiVirusProduct -ErrorAction SilentlyContinue
        if ($av) { return ($av | Select-Object -First 1).displayName }
    } catch { }
    return $null
}

function Get-TpmInfo {
    try {
        $tpm = Get-Tpm -ErrorAction SilentlyContinue
        return [bool]$tpm.TpmPresent
    } catch { return $null }
}

function Get-SecureBootInfo {
    try {
        return [bool](Confirm-SecureBootUEFI -ErrorAction SilentlyContinue)
    } catch { return $null }
}

function Get-MacAddress {
    $adapter = Get-CimInstance Win32_NetworkAdapterConfiguration |
        Where-Object { $_.IPEnabled -eq $true } | Select-Object -First 1
    return $adapter.MACAddress
}

function Get-IpAddress {
    $adapter = Get-CimInstance Win32_NetworkAdapterConfiguration |
        Where-Object { $_.IPEnabled -eq $true } | Select-Object -First 1
    if ($adapter.IPAddress) { return $adapter.IPAddress[0] }
    return $null
}

Write-Host "Coletando inventario do patrimonio $Patrimonio..."

$cs = Get-CimInstance Win32_ComputerSystem
$bios = Get-CimInstance Win32_BIOS
$os = Get-CimInstance Win32_OperatingSystem
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$disco = Get-DiscoInfo

# Usuario atualmente logado (formato DOMINIO\usuario ou MAQUINA\usuario)
$usuarioLogadoCompleto = (Get-CimInstance Win32_ComputerSystem).UserName
$usuarioLogin = $null
if ($usuarioLogadoCompleto) {
    $usuarioLogin = ($usuarioLogadoCompleto -split '\\')[-1].ToLower()
}

$payload = @{
    patrimonio           = $Patrimonio
    fabricante           = $cs.Manufacturer
    modelo               = $cs.Model
    numero_serie         = $bios.SerialNumber
    processador          = $cpu.Name
    memoria_ram          = "$([math]::Round($cs.TotalPhysicalMemory / 1GB, 0)) GB"
    armazenamento        = $disco.capacidade
    tipo_armazenamento   = $disco.tipo
    sistema_operacional  = $os.Caption
    versao_windows       = $os.Version
    build_windows        = $os.BuildNumber
    nome_computador      = $env:COMPUTERNAME
    ip_address           = Get-IpAddress
    mac_address          = Get-MacAddress
    tpm                  = Get-TpmInfo
    secure_boot          = Get-SecureBootInfo
    antivirus            = Get-AntivirusInfo
    usuario_atual_login  = $usuarioLogin
    usuario_atual_nome   = $null
} | ConvertTo-Json

try {
    $resposta = Invoke-RestMethod `
        -Uri "$ApiUrl/inventario/coletar" `
        -Method Post `
        -Headers @{ "X-Agent-Key" = $AgentApiKey } `
        -ContentType "application/json; charset=utf-8" `
        -Body $payload

    Write-Host "Inventario enviado com sucesso para o patrimonio $Patrimonio."
    Write-Host "Usuario atual atualizado para: $usuarioLogin"
}
catch {
    Write-Error "Falha ao enviar inventario: $($_.Exception.Message)"
    exit 1
}
