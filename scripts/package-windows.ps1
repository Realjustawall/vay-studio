param(
    [Parameter(Mandatory)][string]$CodeOssArchive,
    [Parameter(Mandatory)][string]$NodeArchive,
    [Parameter(Mandatory)][string]$ZigArchive,
    [Parameter(Mandatory)][string]$MakeNsis,
    [Parameter(Mandatory)][string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'
$source = Split-Path -Parent $PSScriptRoot
$version = (Get-Content -Raw (Join-Path $source 'package.json') | ConvertFrom-Json).version
$out = [IO.Path]::GetFullPath($OutputDirectory)
$payload = Join-Path $out ('desktop-' + [Guid]::NewGuid().ToString('N'))
$vsix = Join-Path $out "VAY-Studio-$version-win32-x64.vsix"
$setup = Join-Path $out "VAY-Studio-$version-Setup-x64.exe"
New-Item -ItemType Directory -Force $out, $payload, (Join-Path $payload 'toolchain'), (Join-Path $payload 'toolchain/zig') | Out-Null

function Invoke-VerifiedCommand {
    param([string]$Executable, [string[]]$Arguments)
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Executable exited with code $LASTEXITCODE." }
}

$codeArchive = (Resolve-Path -LiteralPath $CodeOssArchive).Path
$nodePackage = (Resolve-Path -LiteralPath $NodeArchive).Path
$zigPackage = (Resolve-Path -LiteralPath $ZigArchive).Path
$nsis = (Resolve-Path -LiteralPath $MakeNsis).Path

Push-Location $source
try {
    Invoke-VerifiedCommand npm @('--prefix', 'runtime', 'ci', '--omit=dev')
    Invoke-VerifiedCommand npm @('--prefix', 'mcp-runtime', 'ci', '--omit=dev')
    Invoke-VerifiedCommand npm @('test')
    Invoke-VerifiedCommand npx @('--yes', '@vscode/vsce@4.1.1', 'package', '--target', 'win32-x64', '--no-dependencies', '--out', $vsix)
    Invoke-VerifiedCommand tar @('-xf', $codeArchive, '-C', $payload)
    Invoke-VerifiedCommand tar @('-xf', $nodePackage, '-C', (Join-Path $payload 'toolchain'), '--strip-components=1')
    Invoke-VerifiedCommand tar @('-xf', $zigPackage, '-C', (Join-Path $payload 'toolchain/zig'), '--strip-components=1')
    Invoke-VerifiedCommand python @((Join-Path $PSScriptRoot 'brand-host.py'), $payload)
    $extensions = Join-Path $payload 'resources/app/extensions/vay-studio'
    New-Item -ItemType Directory -Force $extensions, (Join-Path $payload 'examples') | Out-Null
    Invoke-VerifiedCommand tar @('-xf', $vsix, '-C', $extensions, '--strip-components=1', 'extension')
    Copy-Item (Join-Path $source 'README.md') (Join-Path $payload 'START-HERE.md')
    Copy-Item (Join-Path $PSScriptRoot 'portable-settings.json') (Join-Path $payload 'studio-defaults.json')
    Set-Content -LiteralPath (Join-Path $payload 'examples/counter.vay') -Encoding utf8 -Value '@A.T{"Counter"}Nm{0,1,1,0}'
    Set-Content -LiteralPath (Join-Path $payload 'examples/linux.vay') -Encoding utf8 -Value '@A.Cn{}El{"h1","title","VAY Studio"}'
    $compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
    Invoke-VerifiedCommand $compiler @('/nologo', '/target:winexe', '/reference:System.Windows.Forms.dll',
        ("/win32icon:" + (Join-Path $PSScriptRoot 'studio.ico')), ("/out:" + (Join-Path $payload 'VAY Studio.exe')),
        (Join-Path $PSScriptRoot 'Launcher.cs'))
    Invoke-VerifiedCommand $nsis @('/V2', "/DPAYLOAD=$payload", "/DOUTPUT_FILE=$setup", (Join-Path $PSScriptRoot 'installer.nsi'))
} finally {
    Pop-Location
}
