param(
    [Parameter(Mandatory)][string]$Check,
    [string]$Model
)
$ErrorActionPreference = "Stop"
$cli = Get-Command agy -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
if (!$cli) {
    $cli = @("$env:LOCALAPPDATA/agy/bin/agy.exe", "$env:USERPROFILE/.gemini/bin/agy.exe") |
        Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
}
if (!$cli) { throw "Install or locate the Antigravity CLI before running verification." }
$cliArgs = @("--print-timeout", "30m")
if ($Model) { $cliArgs += @("--model", $Model) }
$prompt = @"
Independently verify the following School-LMS change. Use relevant source, tests and synthetic results only.
Keep project files unchanged. Never open credential files or use live school records.
Report the actual checks executed and their evidence, and identify anything failed or blocked.
$Check
"@
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    & $cli @cliArgs -p $prompt
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
