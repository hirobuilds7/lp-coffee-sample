# LP2（サンプル焙煎所LP）を Cloudflare Workers へ 1 コマンドでデプロイ + 検証する
# 使い方: powershell -ExecutionPolicy Bypass -File .\deploy-cf.ps1
# 正本: memory/project-cloudflare.md（本体を更新したら必ずこれを叩く＝Workers側の取り残し防止）
#
# ★LP1（lp-sample/deploy-cf.ps1）と同じ型。違いは2つだけ：
#   (1) 画像が assets/gen/*.webp（17枚）＝★同じフォルダに生成元の .jpg が居るので webp だけ拾う
#   (2) このページは元から <meta name="robots" content="noindex">（架空ブランドの検索汚染防止）
#       ＝noindex は本番URLでも維持する。_headers の X-Robots-Tag は二重防御。
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

# 1) dist/ を毎回作り直し（公開ホワイトリストのみ。フォルダ直デプロイは内部ファイル混入するので禁止）
if (Test-Path "$root\dist") { Remove-Item -Recurse -Force "$root\dist" }
New-Item -ItemType Directory -Force "$root\dist\assets\gen" | Out-Null
Copy-Item "$root\index.html", "$root\script.js", "$root\style.css" "$root\dist\"
Copy-Item "$root\assets\og.png" "$root\dist\assets\"
Copy-Item "$root\assets\gen\*.webp" "$root\dist\assets\gen\"

# ★出荷物に .jpg が混ざってへんことを機械で確認（混ざると13MB上がる）
$stray = Get-ChildItem -Recurse "$root\dist" -Include *.jpg, *.mjs, *.md | Measure-Object
if ($stray.Count -gt 0) { Write-Error ("dist に出したらアカンファイルが {0} 件混ざっとる" -f $stray.Count) }
$distMB = [math]::Round(((Get-ChildItem -Recurse "$root\dist" | Measure-Object Length -Sum).Sum / 1MB), 2)
Write-Output ("dist 合計 {0} MB" -f $distMB)

# 2) 検索除外（このサンプルは架空ブランド＝索引されたら検索汚染になる）
@'
/*
  X-Robots-Tag: noindex
'@ | Out-File -Encoding ascii "$root\dist\_headers"

# 3) デプロイ
npx --yes wrangler deploy
if ($LASTEXITCODE -ne 0) { Write-Error "wrangler deploy failed (exit $LASTEXITCODE)" }

# 4) 検証＝「出荷される値そのもの」を見る（本文MD5をdistと突合 + ヘッダ実測）
$base = "https://lp-coffee-sample.hirobuilds7.workers.dev"

# ★伝播待ち＝デプロイ直後は数十秒ほど 404 を返す（2026-08-25 実測：直後に検証して19/22がNG、
#   remote の MD5 が全部同一＝同じ404本文を掴んどった）。
#   待たずに鳴らすと「毎回失敗するゲート」になって誰も見んようになる＝先に200を待つ。
Write-Output "伝播待ち..."
# 🔴🔴 2026-08-25 追記＝「200が返る」だけでは足りんかった。
#   PFサイトで favicon を足して再デプロイした直後、**1回目の取得だけ旧版の index.html が返った**
#   （CF-Cache-Status: HIT・十数秒で新版に入れ替わる）。200待ちのゲートはこれを素通しして
#   検証段で「NG index.html」と鳴る＝★待つべきは200やなく「中身が新版になること」。
$localIndex = (Get-FileHash -Algorithm MD5 "$root\dist\index.html").Hash
$ready = $false
for ($i = 1; $i -le 30; $i++) {
  $tmp = [System.IO.Path]::GetTempFileName()
  curl.exe -sL --max-time 10 -o $tmp "$base/"
  $remoteIndex = (Get-FileHash -Algorithm MD5 $tmp).Hash
  Remove-Item $tmp -Force
  if ($remoteIndex -eq $localIndex) { Write-Output ("  {0}回目で新版の index.html が返った" -f $i); $ready = $true; break }
  Start-Sleep -Seconds 3
}
if (-not $ready) { Write-Error "90秒待っても新版の index.html が返らん＝デプロイを疑う" }
$files = @("index.html", "script.js", "style.css", "assets/og.png")
Get-ChildItem "$root\dist\assets\gen\*.webp" | ForEach-Object { $files += "assets/gen/$($_.Name)" }
$fail = 0
foreach ($f in $files) {
  $localPath = Join-Path "$root\dist" ($f -replace '/', '\')
  $local = (Get-FileHash -Algorithm MD5 $localPath).Hash
  $tmp = [System.IO.Path]::GetTempFileName()
  curl.exe -sL --max-time 30 -o $tmp "$base/$f"
  $remote = (Get-FileHash -Algorithm MD5 $tmp).Hash
  Remove-Item $tmp -Force
  if ($local -eq $remote) { Write-Output ("OK  {0}  {1}" -f $f, $remote) }
  else { Write-Output ("NG  {0}  local={1} remote={2}" -f $f, $local, $remote); $fail++ }
}
Write-Output "--- headers (X-Robots-Tag が出とるか) ---"
curl.exe -sI "$base/"
Write-Output "--- _headers 自体が配信されてへんか (404 が正) ---"
curl.exe -s -o NUL -w "GET /_headers -> HTTP %{http_code}`n" "$base/_headers"
if ($fail -gt 0) { Write-Error ("VERIFY FAILED: {0} file(s) mismatch" -f $fail) }
Write-Output ("VERIFY OK: {0}/{0} hash match" -f $files.Count)
