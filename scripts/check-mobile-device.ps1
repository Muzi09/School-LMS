param(
    [string]$Serial,
    [int]$MetroPort = 8081,
    [switch]$OpenExpo
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root 'Mobile/.env.local'
$adb = (Get-Command adb -CommandType Application -ErrorAction Stop).Source

if (-not (Test-Path -LiteralPath $envFile)) {
    throw 'Mobile/.env.local is missing. Set EXPO_PUBLIC_API_BASE_URL to a backend address reachable by the phone.'
}
$apiLine = Get-Content -LiteralPath $envFile | Where-Object { $_ -match '^EXPO_PUBLIC_API_BASE_URL=' } | Select-Object -Last 1
if (-not $apiLine) { throw 'EXPO_PUBLIC_API_BASE_URL is missing from Mobile/.env.local.' }
$apiValue = ($apiLine -split '=', 2)[1].Trim()
$apiUri = $null
if (-not [uri]::TryCreate($apiValue, [UriKind]::Absolute, [ref]$apiUri) -or $apiUri.Scheme -notin @('http', 'https')) {
    throw 'EXPO_PUBLIC_API_BASE_URL must be an absolute HTTP(S) URL.'
}

$lines = @(& $adb devices -l)
if ($LASTEXITCODE -ne 0) { throw 'adb devices failed.' }
$ready = @($lines | ForEach-Object { if ($_ -match '^([^\s]+)\s+device\b') { $Matches[1] } })
$physical = @($ready | Where-Object { $_ -notmatch '^emulator-' })
if (-not $Serial) {
    if ($physical.Count -eq 0) {
        Write-Output 'physical_device=missing'
        Write-Output 'Connect a USB data cable and approve USB debugging, or pair Wireless debugging while phone and PC are clients of the same Wi-Fi network.'
        exit 2
    }
    if ($physical.Count -gt 1) { throw 'Multiple physical devices are connected. Pass -Serial.' }
    $Serial = $physical[0]
}
if ($Serial -notin $ready -or $Serial -match '^emulator-') { throw 'The requested physical device is not ready in adb devices.' }

$model = (& $adb -s $Serial shell getprop ro.product.model).Trim()
$booted = (& $adb -s $Serial shell getprop sys.boot_completed).Trim() -eq '1'
$expoInstalled = @(& $adb -s $Serial shell pm path host.exp.exponent | Where-Object { $_ -match '^package:' }).Count -gt 0
$inputResult = @(& $adb -s $Serial shell input keyevent 0 2>&1)
$inputReady = $LASTEXITCODE -eq 0 -and -not ($inputResult -match 'INJECT_EVENTS|SecurityException')
$usbReverse = $apiUri.Host -in @('127.0.0.1', 'localhost')
$hostAddress = if ($usbReverse) { '127.0.0.1' } else { $apiUri.Host }
if ($usbReverse) {
    & $adb -s $Serial reverse "tcp:$($apiUri.Port)" "tcp:$($apiUri.Port)" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not reverse the backend port over USB.' }
    & $adb -s $Serial reverse "tcp:$MetroPort" "tcp:$MetroPort" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not reverse the Expo port over USB.' }
}

function Test-Endpoint([string]$Url) {
    try { return (Invoke-WebRequest -Uri $Url -TimeoutSec 5 -UseBasicParsing).StatusCode -eq 200 }
    catch { return $false }
}
$backendUrl = "{0}://{1}:{2}/health/ready" -f $apiUri.Scheme, $hostAddress, $apiUri.Port
$metroUrl = "http://{0}:{1}/status" -f $hostAddress, $MetroPort
$backendReady = Test-Endpoint $backendUrl
$metroReady = Test-Endpoint $metroUrl

Write-Output "physical_device=$Serial"
Write-Output "model=$model"
Write-Output "booted=$booted"
Write-Output "expo_go_installed=$expoInstalled"
Write-Output "input_ready=$inputReady"
Write-Output "transport=$(if ($usbReverse) { 'usb_reverse' } else { 'network' })"
Write-Output "backend_ready=$backendReady"
Write-Output "metro_ready=$metroReady"
Write-Output "expo_url=exp://$($hostAddress):$MetroPort"

if ($OpenExpo) {
    if (-not $booted -or -not $expoInstalled -or -not $backendReady -or -not $metroReady) {
        throw 'Cannot open Expo until device, Expo Go, backend, and Metro are ready.'
    }
    & $adb -s $Serial shell am start -a android.intent.action.VIEW -d "exp://$($hostAddress):$MetroPort"
    if ($LASTEXITCODE -ne 0) { throw 'Could not open the Expo project on the device.' }
}
