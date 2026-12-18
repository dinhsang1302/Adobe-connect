[CmdletBinding()]
param([switch]$Inside)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
if(!$IsWindows -or $PSVersionTable.PSVersion.Major -lt 7){throw 'Windows and PowerShell 7 required'}
. (Join-Path $PSScriptRoot 'Desktop.ps1')
$job=(Resolve-Path -LiteralPath $env:CODEX_ADOBE_JOB).Path
$frames=(Resolve-Path -LiteralPath $env:CODEX_FRAME_DIR).Path
$inputFolder=(Resolve-Path -LiteralPath (Join-Path $job 'input')).Path
$inputs=@($env:CODEX_FRAME_INPUTS.Split('|'))
if(!$inputs.Count -or $inputs.Count -gt 3 -or [IO.Path]::GetDirectoryName($frames) -ne $job){throw 'Unexpected batch'}
foreach($copy in $inputs){
    $entry=Get-Item -LiteralPath $copy
    if($entry.DirectoryName -ne $inputFolder -or ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $entry.Extension -notmatch '^\.(arw|dng|nef|cr2|cr3|orf|raf|rw2|png|tif|tiff|jpe?g)$'){throw 'Input must be a job copy'}
}
$ae=Get-Item -LiteralPath $env:CODEX_AE_CONSOLE
if($ae.Name -ne 'AfterFX.com' -or !(Test-Path -LiteralPath (Join-Path $ae.DirectoryName 'AfterFX.exe') -PathType Leaf)){throw 'Invalid After Effects installation'}
function Test-ActiveAE {
    $existing=@(Get-Process -Name AfterFX -ErrorAction SilentlyContinue | Where-Object SessionId -eq ([Diagnostics.Process]::GetCurrentProcess().SessionId))
    if($existing.Count){throw 'After Effects is already in use. No action sent.'}
}
$ok=Join-Path $frames 'finished.txt'
$problem=Join-Path $frames 'incomplete.txt'
if(!$Inside){
    if(@(Get-ChildItem -LiteralPath $frames -Force).Count){throw 'A fresh export directory is required'}
    Test-ActiveAE
    $env:CODEX_ACR_PRIVATE='ACR_'+[guid]::NewGuid().ToString('N')
    $helper=[ACRDesk]::StartRawHelper((Join-Path $PSHOME 'pwsh.exe'),$env:CODEX_ACR_PRIVATE,$PSCommandPath)
    $process=Get-Process -Id $helper -ErrorAction SilentlyContinue
    if($process -and !$process.WaitForExit(600000)){throw 'After Effects still working. Inspect the job folder before retrying.'}
    if(Test-Path -LiteralPath $problem){throw [IO.File]::ReadAllText($problem)}
    if(!(Test-Path -LiteralPath $ok) -or [IO.File]::ReadAllText($ok).Trim() -ne $env:CODEX_ACR_PRIVATE){throw 'No verified response from After Effects. Inspect the job folder.'}
    Write-Output "Private After Effects session completed $($inputs.Count) frames."
    return
}
try{
    $owner=$env:CODEX_ACR_PRIVATE
    if($owner -notmatch '^ACR_[a-f0-9]{32}$' -or [ACRDesk]::OwnDesk() -ne $owner){throw 'Private desktop not confirmed'}
    Test-ActiveAE
    $jsx=[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'parallel.jsx')).Replace('__OWNER__',$owner) -replace '[\r\n]+',' '
    if($jsx.Contains('"') -or $jsx.Contains('//') -or $jsx.Length -gt 7000){throw 'Unexpected inline script'}
    $log=Join-Path $frames 'afterfx.log'
    & $ae.FullName -m -noui -s $jsx 2>&1 | Out-File -LiteralPath $log -Encoding utf8
    if($LASTEXITCODE){throw "After Effects reported $LASTEXITCODE. See $log"}
    for($i=0;$i -lt $inputs.Count;$i++){
        $png=Join-Path $frames "$i.png"
        if(!(Test-Path -LiteralPath $png -PathType Leaf) -or (Get-Item -LiteralPath $png).Length -lt 64){
           throw "After Effects did not finish frame $i. Check Camera Raw support, XMP or DNG conversion. No Photoshop document was accessed."
        }
    }
    [IO.File]::WriteAllText($ok,$owner)
} catch {
    [IO.File]::WriteAllText($problem,$_.Exception.Message)
    exit 1
}
