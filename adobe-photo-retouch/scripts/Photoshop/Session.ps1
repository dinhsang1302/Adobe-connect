[CmdletBinding()]
param([ValidateSet('Probe','Start','Check','Test','Render','Audit','Close')][string]$Action='Probe',[switch]$Inside)
$ErrorActionPreference='Stop'
$work=$env:CODEX_ADOBE_JOB
if ($Action -ne 'Probe' -and (!$work -or !(Test-Path -LiteralPath $work -PathType Container))) {throw 'Run through scripts/adobe.cjs with an isolated job directory.'}
if ($PSVersionTable.PSVersion.Major -lt 7 -or !$IsWindows) {throw 'Run with PowerShell 7 on Windows.'}
if ($env:CODEX_PS_EXE) {
    $exe=(Get-Item -LiteralPath $env:CODEX_PS_EXE -ErrorAction Stop).FullName
} else {
    $options=@(Get-ChildItem -LiteralPath (Join-Path $env:ProgramFiles 'Adobe') -Directory -Filter 'Adobe Photoshop*' -ErrorAction SilentlyContinue | ForEach-Object {
        $file=Join-Path $_.FullName 'Photoshop.exe'
        if (Test-Path -LiteralPath $file -PathType Leaf){$file}
    })
    if ($options.Count -ne 1){throw 'Select the correct installed Photoshop.exe using CODEX_PS_EXE for this session.'}
    $exe=$options[0]
}
if ([IO.Path]::GetFileName($exe) -ne 'Photoshop.exe'){throw 'Expected Photoshop.exe'}
if ($Action -eq 'Probe') {
    $type=[Type]::GetTypeFromProgID('Photoshop.Application',$false)
    [pscustomobject]@{Executable=$exe; Version=(Get-Item -LiteralPath $exe).VersionInfo.FileVersion; COMRegistered=($null -ne $type); Running=@(Get-Process -Name Photoshop -ErrorAction SilentlyContinue).Count}
    return
}
if ($PSCommandPath.Contains('"')) {throw 'Invalid script path'}
# Only a new instance. Never attach to an existing user's Photoshop or change the input desktop.
. (Join-Path $PSScriptRoot 'Desktop.ps1')
function Get-PhotoshopProcesses {
    Get-Process -Name Photoshop -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -eq [System.Diagnostics.Process]::GetCurrentProcess().SessionId }
}
function Assert-IsolatedPhotoshop($record) {
    $running=@(Get-PhotoshopProcesses)
    if ($running.Count -ne 1 -or $running[0].Id -ne $record.ProcessNumber -or $running[0].Path -ne $exe -or $running[0].StartTime.ToFileTimeUtc().ToString() -ne $record.Created) {throw 'Isolated instance not found or different Photoshop present'}
    $p=$running[0]
    if ($record.Desktop -notmatch '^ACR_[0-9a-f]{32}$') {throw 'Unrecognized desktop'}
    $n=[ACRDesk]::PrivateWindows($record.Desktop,$p.Id)
    $location=[ACRDesk]::OnDesktop($p.Threads[0].Id)
    if ($Action -eq 'Check') {Write-Output "Private desktop matches $n windows for PID $($p.Id). Thread desktop $location."}
    if($n -lt 1 -and $location -ne $record.Desktop) {throw "No confirmation of desktop [$location]. No script sent."}
}
if ($Action -eq 'Start' -and !$Inside){
    if (@(Get-PhotoshopProcesses).Count -gt 0){throw 'Photoshop is already running. No action.'}
    if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) {throw 'Photoshop is unavailable'}
    $name='ACR_'+[guid]::NewGuid().ToString('N')
    $number=[ACRDesk]::Start($exe,$name)
    $start=(Get-Process -Id $number).StartTime.ToFileTimeUtc().ToString()
    $state=[pscustomobject]@{ProcessNumber=$number; Desktop=$name; Created=$start}
    $state | ConvertTo-Json | Set-Content -Encoding ASCII -LiteralPath (Join-Path $work ($name+'.json'))
    Write-Output "Photoshop PID $number launched on a separate desktop, SW_HIDE."
    for ($attempt=0; $attempt -lt 35; $attempt++) {
        Start-Sleep -Milliseconds 500
        if ([ACRDesk]::PrivateWindows($state.Desktop,$number) -gt 0) {break}
    }
} else {
    $log=Get-ChildItem -LiteralPath $work -Filter 'ACR_*.json' -File | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
    if(-not $log) {throw 'No dedicated session'}
    $state=Get-Content -LiteralPath $log.FullName -Raw | ConvertFrom-Json
}
Assert-IsolatedPhotoshop $state
$reply=Join-Path $work ($state.Desktop+'-'+$Action+'.txt')
if (!$Inside) {
    $sentAt=[DateTime]::UtcNow
    $helper=[ACRDesk]::PrivatePowerShell($state.Desktop,(Join-Path $PSHOME 'pwsh.exe'),$PSCommandPath,$Action)
    $worker=Get-Process -Id $helper -ErrorAction SilentlyContinue
    if ($worker -and !$worker.WaitForExit(600000)){throw 'The background task is still working. Check the log before retrying.'}
    if ($worker -and $null -ne $worker.ExitCode -and $worker.ExitCode -ne 0) {throw "Helper failed. Read $reply"}
    if (!(Test-Path -LiteralPath $reply) -or (Get-Item -LiteralPath $reply).LastWriteTimeUtc -lt $sentAt.AddMilliseconds(-250)) {throw 'No fresh response from helper.'}
    $messages=@(Get-Content -LiteralPath $reply -Encoding utf8)
    Write-Output $messages
    if ($messages[-1] -ne 'OK') { throw 'The isolated worker did not finish successfully.' }
    return
}
if ([ACRDesk]::OwnDesk() -ne $state.Desktop) { throw 'Worker is not on the private desktop' }
function Write-Result($text){$text | Add-Content -LiteralPath $reply -Encoding UTF8}
$stamp=Get-Date -Format 'HH:mm:ss'
"Private helper verified at $stamp" | Set-Content -LiteralPath $reply -Encoding UTF8
trap { if ($Inside){$_.Exception.Message | Add-Content -LiteralPath $reply -Encoding UTF8; exit 1} else {break} }
$attempts=if ($Action -eq 'Start'){40}else{3}
$app=$null
for ($i=0;$i -lt $attempts;$i++){
    try {$app=[ACRDesk]::Active(); if($null -ne $app){break}}catch{$reason=$_.Exception.Message}
    Start-Sleep -Seconds 1
}
if ($null -eq $app) {throw "Waiting for Photoshop automation. $reason"}
Assert-IsolatedPhotoshop $state
$info = $app.DoJavaScript('app.version+" | docs="+app.documents.length+" | "+app.path.fsName')
Write-Result "Private desktop verified. Photoshop $info"
if ($Action -in @('Test','Render','Audit')) {
    if ($info -notmatch 'docs=0 ') {throw 'A document is open. Refusing to change anything.'}
    $job=Join-Path $PSScriptRoot 'render.jsx'
    if($Action -eq 'Audit') {$job=Join-Path $PSScriptRoot 'audit.jsx'}


    $source=Get-Content -LiteralPath $job -Raw -Encoding UTF8
    $script=$source.Replace('__MODE__',$Action).Replace('__WORK__',($work.Replace('\','/')))
    $report=$app.DoJavaScript($script)
    if ($report -match '^ERROR') { throw $report }
    Write-Result $report
}
if ($Action -eq 'Close'){
    Assert-IsolatedPhotoshop $state
    if ($info -notmatch 'docs=0 ') {throw 'Not closing an instance with open documents'}
    $instance=Get-Process -Id $state.ProcessNumber
    try{ $app.Quit() }catch { if(-not $instance.WaitForExit(15000)){throw} }
    if (-not $instance.WaitForExit(20000)) {throw 'Waiting for the private application to exit'}
    Write-Result 'Dedicated Photoshop instance closed normally.'
}
Write-Result 'OK'

