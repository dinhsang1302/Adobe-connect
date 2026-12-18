$ErrorActionPreference='Stop'
$registry=$null
$cls=[Microsoft.Win32.Registry]::ClassesRoot.OpenSubKey('Photoshop.Application\CLSID')
if ($cls) {
    $key=[Microsoft.Win32.Registry]::ClassesRoot.OpenSubKey(('CLSID\'+$cls.GetValue('')+'\LocalServer32'))
    if ($key -and $key.GetValue('') -match '^"?([A-Za-z]:\\.+?\\Photoshop\.exe)"?(?:\s.*)?$') {$registry=$Matches[1]}
}
$ps=@(Get-ChildItem -LiteralPath (Join-Path $env:ProgramFiles 'Adobe') -Filter 'Adobe Photoshop*' -Directory -ErrorAction SilentlyContinue | ForEach-Object {
   $file=Join-Path $_.FullName 'Photoshop.exe'
   if(Test-Path -LiteralPath $file -PathType Leaf){$file}
})
$exe=$null
if ($env:CODEX_PS_EXE) {$exe=$env:CODEX_PS_EXE}
elseif ($registry -and (Test-Path -LiteralPath $registry -PathType Leaf)) {$exe=$registry}
elseif ($ps.Count -eq 1) {$exe=$ps[0]}
if ($exe -and (!(Test-Path -LiteralPath $exe -PathType Leaf) -or [IO.Path]::GetFileName($exe) -ne 'Photoshop.exe')) {$exe=$null}
$acr=Join-Path $env:CommonProgramFiles 'Adobe\Plug-Ins\CC\File Formats\Camera Raw.8bi'
$lr=Join-Path $env:ProgramFiles 'Adobe\Adobe Lightroom Classic\Lightroom.exe'
$ae=$null
$candidates=Get-ChildItem -LiteralPath (Join-Path $env:ProgramFiles 'Adobe') -Filter 'Adobe After Effects *' -Directory -ErrorAction SilentlyContinue | Sort-Object Name -Descending
foreach($folder in $candidates){
    $console=Join-Path $folder.FullName 'Support Files\AfterFX.com'
    $engine=Join-Path $folder.FullName 'Support Files\AfterFX.exe'
    if((Test-Path -LiteralPath $console -PathType Leaf) -and (Test-Path -LiteralPath $engine -PathType Leaf)){$ae=$console;break}
}
function Read-AdobeVersion($file){
    if($file -and (Test-Path -LiteralPath $file -PathType Leaf)){return (Get-Item -LiteralPath $file).VersionInfo.FileVersion}
}
function Get-AdobeCount([string]$processName){
    return @(Get-Process -Name $processName -ErrorAction SilentlyContinue | Where-Object {$_.SessionId -eq [Diagnostics.Process]::GetCurrentProcess().SessionId}).Count
}
$result=[ordered]@{
    powershell=$PSVersionTable.PSVersion.ToString()
    selected=$exe
    photoshop=Read-AdobeVersion $exe
    installations=$ps
    comRegistered=($null -ne [Type]::GetTypeFromProgID('Photoshop.Application',$false))
    comPath=$registry
    running=Get-AdobeCount 'Photoshop'
    cameraRaw=Read-AdobeVersion $acr
    lightroom=Read-AdobeVersion $lr
    lightroomRunning=Get-AdobeCount 'Lightroom'
    afterEffectsConsole=$ae
    afterEffects=if($ae){Read-AdobeVersion $engine}
    afterEffectsRunning=Get-AdobeCount 'AfterFX'
}
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
$result | ConvertTo-Json -Compress
