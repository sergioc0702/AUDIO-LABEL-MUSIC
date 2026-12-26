# Read-only sampling. Start playback first and use wireless ADB for battery measurements.
param(
  [ValidateRange(2, 3600)][int]$Samples = 11,
  [ValidateRange(1, 600)][int]$IntervalSeconds = 60,
  [string]$Serial
)
$ErrorActionPreference = 'Stop'
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA/Android/Sdk" }
$adb = Join-Path $sdk 'platform-tools/adb.exe'
$target = @()
if ($Serial) { $target = @('-s', $Serial) }

function Read-AndroidDump([string]$Service) {
  $output = & $adb @target shell dumpsys $Service
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo leer el dispositivo mediante ADB.' }
  return ($output -join [Environment]::NewLine)
}

for ($i = 0; $i -lt $Samples; $i++) {
  if ($i) { Start-Sleep -Seconds $IntervalSeconds }
  $memory = & $adb @target shell dumpsys meminfo com.mymusicapp.player
  if ($LASTEXITCODE -ne 0 -or ($memory -join ' ') -notmatch 'TOTAL(?: PSS:)?\s+(\d+)') {
    throw 'Conecta un dispositivo autorizado e inicia la reproducción en Mi Música.'
  }
  $pss = [long]$Matches[1]
  $battery = Read-AndroidDump 'battery'
  [pscustomobject]@{
    Time = (Get-Date).ToString('o')
    PssKiB = $pss
    BatteryPercent = if ($battery -match 'level: *(\d+)') { [int]$Matches[1] }
    ChargeMicroAh = if ($battery -match 'Charge counter: *(\d+)') { [long]$Matches[1] }
    Powered = $battery -match 'powered: true'
  }
}
