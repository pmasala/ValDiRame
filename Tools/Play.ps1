param(
    [string]$EngineRoot = "$env:ProgramFiles\Epic Games\UE_5.5",
    [switch]$BuildOnly
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root 'ValDiRame.uproject'
$build = Join-Path $EngineRoot 'Engine\Build\BatchFiles\Build.bat'
$editor = Join-Path $EngineRoot 'Engine\Binaries\Win64\UnrealEditor.exe'
foreach ($file in @($project, $build, $editor)) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
        throw "File assente ($file). Verifica la cartella specificata con -EngineRoot."
    }
}
& $build ValDiRameEditor Win64 Development "-Project=$project" -WaitMutex
if ($LASTEXITCODE -ne 0) { throw "Compilazione fallita ($LASTEXITCODE)." }
if (-not $BuildOnly) {
    & $editor $project -game -windowed -ResX=1600 -ResY=900 -log
}
