[CmdletBinding()]
param([Parameter(Mandatory)][ValidateSet('Test','Render','Audit')][string]$Mode)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
$workRoot=$env:CODEX_ADOBE_JOB
if (!$workRoot -or !(Test-Path -LiteralPath $workRoot -PathType Container)) {throw 'Missing job directory'}
if (@(Get-ChildItem -LiteralPath $workRoot -Filter 'ACR_*.json').Count) {throw 'Use a fresh job directory'}
$runner=Join-Path $PSScriptRoot 'Session.ps1'
$busy=$false
try{
    & $runner -Action Start
    & $runner -Action Check
    & $runner -Action $Mode
} catch {
    $busy=$_.Exception.Message -like 'The background task is still working.*'
    throw
} finally {
    if (!$busy -and @(Get-ChildItem -LiteralPath $workRoot -Filter 'ACR_*.json').Count -eq 1){
        & $runner -Action Close
    }
}
