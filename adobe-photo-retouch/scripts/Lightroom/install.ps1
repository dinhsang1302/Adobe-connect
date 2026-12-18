[CmdletBinding()]
param([switch]$Update)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$source = Join-Path $PSScriptRoot 'CodexLightroom.lrplugin'
$modules = Join-Path $env:APPDATA 'Adobe\Lightroom\Modules'
$target = Join-Path $modules 'CodexLightroom.lrplugin'
$names = @('Info.lua','Link.lua','Startup.lua','Shutdown.lua','Pause.lua','Status.lua','Actions.lua')
if (-not (Test-Path -LiteralPath $modules -PathType Container)) {throw 'Lightroom Modules folder missing'}
if ((Get-Item -LiteralPath $modules).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Unexpected link for Modules' }
foreach($name in $names){
    if (-not (Test-Path -LiteralPath (Join-Path $source $name) -PathType Leaf)) {throw "Missing $name. Run node lightroom.cjs prepare first."}
}
if (Test-Path -LiteralPath $target) {
    if (-not $Update) { throw 'The plug-in already exists. Use -Update only for this bridge.' }
    if ((Get-Item -LiteralPath $target).Attributes -band [IO.FileAttributes]::ReparsePoint) {throw 'Refusing a linked directory'}
    $original = Get-Content -LiteralPath (Join-Path $target 'Info.lua') -Raw -Encoding UTF8
    if (-not $original.Contains('local.codex.lightroom.bridge')) {throw 'Not our plug-in'}
} else {
    New-Item -ItemType Directory -Path $target | Out-Null
}
foreach($name in $names) {
    $from = Join-Path $source $name
    $to = Join-Path $target $name
    if (Test-Path -LiteralPath $to) {
        if ((Get-Item -LiteralPath $to).Attributes -band [IO.FileAttributes]::ReparsePoint) {throw 'Unexpected file link'}
        if ((Get-FileHash -LiteralPath $from).Hash -eq (Get-FileHash -LiteralPath $to).Hash) { continue }
        if (-not $Update) {throw 'Refusing to overwrite'}
    }
    Copy-Item -LiteralPath $from -Destination $to
    if ((Get-FileHash -LiteralPath $from).Hash -ne (Get-FileHash -LiteralPath $to).Hash) {throw "Verification failed for $name"}
}
Write-Output "Verified $($names.Count) plug-in files at $target"
