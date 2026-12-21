# 受け入れ確認・知人の確認を、ダブルクリック1回で始めるための起動の仕組み（Windows）
# 使い方: リポジトリ直下の .cmd をダブルクリックする（中でこのファイルを呼ぶ）
#   -Mode accept   : 説明資料と確認表、確認に使う3つの窓（Chrome・Edge・Chrome のシークレット）を開く
#   -Mode scenario : 知人向けのシナリオ表と、2つの窓（Chrome の登録画面・Edge）を開く
#   -NoOpen        : サーバーの起動と待ちだけ（ブラウザは開かない。試しに動かすとき用）
# ポートは CLAUDE.md の表のとおり固定（5432・8080・5173）。使用中なら、動いているものをそのまま使う。
param(
    [ValidateSet('accept', 'scenario')][string]$Mode = 'accept',
    [switch]$NoOpen
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$rootQ = $root.Replace("'", "''")  # 別の窓に渡す文字列の中で ' を壊さないため
Set-Location $root

function Say($text) { Write-Host "[RaiseChat] $text" }

function Test-Port([int]$port) {
    # Vite は ::1（IPv6）だけで待つことがあるので、IPv4 と IPv6 の両方を試す
    foreach ($addr in @('127.0.0.1', '::1')) {
        $ip = [System.Net.IPAddress]::Parse($addr)
        $client = New-Object System.Net.Sockets.TcpClient($ip.AddressFamily)
        try {
            $task = $client.ConnectAsync($ip, $port)
            if ($task.Wait(1500) -and $client.Connected) { return $true }
        } catch {
        } finally {
            $client.Close()
        }
    }
    return $false
}

function Wait-Port([int]$port, [string]$name, [int]$seconds) {
    $deadline = (Get-Date).AddSeconds($seconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-Port $port) { Say "$name ($port) OK"; return }
        Start-Sleep -Seconds 2
    }
    throw "$name ($port) が $seconds 秒たっても起動しませんでした。開いた窓の表示を確かめてください"
}

function Stop-WithMessage($text) {
    Write-Host ''
    Write-Host "[RaiseChat] 止まりました: $text" -ForegroundColor Red
    Read-Host 'Enter で閉じます'
    exit 1
}

try {
    # 1. .env（DB のパスワード）を読む。無ければ見本から作る
    if (-not (Test-Path '.env')) {
        Copy-Item '.env.example' '.env'
        Say '.env が無かったので .env.example から作りました'
    }
    foreach ($line in Get-Content '.env') {
        if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
            Set-Item -Path "Env:$($Matches[1])" -Value $Matches[2].Trim().Trim('"')
        }
    }

    # 2. DB（Docker）
    if (-not (Test-Port 5432)) {
        docker info *> $null
        if ($LASTEXITCODE -ne 0) { Stop-WithMessage 'Docker Desktop が起動していません。起動してから、もう一度ダブルクリックしてください' }
        Say 'DB を起動します'
        docker compose up -d
        if ($LASTEXITCODE -ne 0) { Stop-WithMessage 'docker compose up -d が失敗しました' }
    }
    Wait-Port 5432 'DB' 60

    # 3. API（Spring Boot）。別の窓で動かす（閉じると止まる）
    if (-not (Test-Port 8080)) {
        Say 'API を別の窓で起動します（初回は数分かかります）'
        $cmd = "`$Host.UI.RawUI.WindowTitle = 'RaiseChat API 8080 (close to stop)'; Set-Location '$rootQ\backend'; .\gradlew.bat bootRun"
        Start-Process powershell -ArgumentList '-NoExit', '-NoProfile', '-Command', $cmd | Out-Null
    }

    # 4. 画面（Vite）。別の窓で動かす（閉じると止まる）
    if (-not (Test-Port 5173)) {
        Say '画面を別の窓で起動します'
        $cmd = "`$Host.UI.RawUI.WindowTitle = 'RaiseChat web 5173 (close to stop)'; Set-Location '$rootQ\frontend'; if (-not (Test-Path node_modules)) { npm ci }; npm run dev"
        Start-Process powershell -ArgumentList '-NoExit', '-NoProfile', '-Command', $cmd | Out-Null
    }

    Wait-Port 8080 'API' 300
    Wait-Port 5173 '画面' 180

    if ($NoOpen) { Say '起動を確かめました（-NoOpen なのでブラウザは開きません）'; exit 0 }

    # 5. ブラウザを開く
    $chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
                "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
                "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
    $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
              "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $chrome -or -not $edge) { Stop-WithMessage 'Chrome と Edge の両方が必要です（見つかりませんでした）' }

    $docs = ([Uri](Join-Path $root 'docs')).AbsoluteUri
    $app = 'http://localhost:5173'

    if ($Mode -eq 'accept') {
        # 読む物（説明資料と確認表）を1つの窓のタブに
        Start-Process $chrome -ArgumentList '--new-window', "$docs/guide.html", "$docs/acceptance-check.html"
        Start-Sleep -Milliseconds 800
        Start-Process $chrome -ArgumentList '--new-window', "$app/register"     # A: ふつうの Chrome
        Start-Process $edge -ArgumentList '--new-window', "$app/register"       # B: Edge（通知を確かめるのでシークレットにしない）
        Start-Process $chrome -ArgumentList '--incognito', "$app/register"      # C: Chrome のシークレット
        Say '開きました: 説明資料と確認表（タブ2つ）／A＝Chrome・B＝Edge・C＝Chrome のシークレット'
    } else {
        Start-Process $chrome -ArgumentList '--new-window', "$docs/scenario-check.html"
        Start-Sleep -Milliseconds 800
        Start-Process $chrome -ArgumentList '--new-window', "$app/register"     # 知人の窓
        Start-Process $edge -ArgumentList '--new-window', $app                  # 相手役（作った本人）の窓
        Say '開きました: シナリオ表／知人の窓＝Chrome の登録画面・相手役の窓＝Edge'
    }
    Say 'サーバーを止めるときは、タイトルが「RaiseChat API」「RaiseChat web」の窓を閉じてください'
    Start-Sleep -Seconds 6
} catch {
    Stop-WithMessage $_.Exception.Message
}
