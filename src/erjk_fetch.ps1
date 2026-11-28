# ERJK aruannete allalaadimine aruande kaupa (lehe enda JSON-otspunktid)
# Kasutus: pwsh erjk_fetch.ps1 -Out <kaust> [-Fresh] [-Recent]
#   -Fresh:  loe aruannete loend uuesti (uued kvartalid ja valimised); olemasolevaid aruandeid uuesti ei laadita
#   -Recent: laadi uuesti ka viimase ~aasta aruanded (parandatud aruannete jaoks)
# ERJK-l pole avalikku API-t; lehe tabelid tulevad JSON-otspunktidest /api/erjk/quarterly_revenues/<id>,
# /api/erjk/quarterly_expenses/<id> ja /api/erjk/event_reports/<id>, aruannete id-d vormi AJAX-päringust.
# Töötab Windowsi ja Linuxi PowerShell 7-ga (GitHub Actions).
param([Parameter(Mandatory = $true)][string]$Out, [switch]$Fresh, [switch]$Recent)
$ErrorActionPreference = 'Stop'
$base = 'https://erjk.ee'
$qPage = "$base/et/aruanded/erakondade-tulud-ja-laekumised"
$ePage = "$base/et/aruanded/valimiskampaaniad"
$qDir = Join-Path $Out 'q'
$eDir = Join-Path $Out 'ev'
New-Item -ItemType Directory -Force $Out, $qDir, $eDir | Out-Null
$hdr = @{ 'X-Requested-With' = 'XMLHttpRequest'; 'Accept' = 'application/json, text/javascript, */*; q=0.01' }

function Get-Page($url) {
  for ($t = 0; $t -lt 4; $t++) {
    try { $r = Invoke-WebRequest -UseBasicParsing $url -SessionVariable s -TimeoutSec 60; return @{ r = $r; s = $s } } catch { Start-Sleep -Seconds (2 + 3 * $t) }
  }
  throw "ei õnnestunud: $url"
}
function Get-SelectOptions($html, $name) {
  $m = [regex]::Match($html, '<select[^>]*name="' + $name + '"[^>]*>(.*?)</select>', 'Singleline')
  [regex]::Matches($m.Groups[1].Value, '<option value="(\d+)"[^>]*>(.*?)</option>', 'Singleline') | ForEach-Object {
    [pscustomobject]@{ id = $_.Groups[1].Value; label = [System.Net.WebUtility]::HtmlDecode($_.Groups[2].Value.Trim()) }
  }
}
function Get-AjaxOptions($pageUrl, $formId, $field, $value) {
  for ($t = 0; $t -lt 4; $t++) {
    try {
      $p = Get-Page $pageUrl
      $fb = [regex]::Match($p.r.Content, 'name="form_build_id" value="([^"]+)"').Groups[1].Value
      $body = @{ $field = $value; form_build_id = $fb; form_id = $formId; _triggering_element_name = $field; _drupal_ajax = '1' }
      $a = Invoke-WebRequest -UseBasicParsing -Method Post -Uri ($pageUrl + '?ajax_form=1&_wrapper_format=drupal_ajax') -Body $body -WebSession $p.s -Headers $hdr -TimeoutSec 60
      $cmds = $a.Content | ConvertFrom-Json
      $html = ($cmds | Where-Object { $_.command -eq 'insert' -and $_.data -match '<option' } | Select-Object -First 1).data
      if (-not $html) { return @() }
      return [regex]::Matches($html, '<option value="(\d+)"[^>]*>(.*?)</option>', 'Singleline') | ForEach-Object {
        [pscustomobject]@{ id = $_.Groups[1].Value; label = [System.Net.WebUtility]::HtmlDecode($_.Groups[2].Value.Trim()) }
      }
    } catch { Start-Sleep -Seconds (2 + 3 * $t) }
  }
  throw "AJAX ei õnnestunud: $pageUrl $field=$value"
}

# ---------- indeks: erakonnad -> kvartaliaruanded; valimised -> kampaaniaaruanded
$idxFile = Join-Path $Out 'index.json'
if ($Fresh -and (Test-Path $idxFile)) { Remove-Item -LiteralPath $idxFile }
if (Test-Path $idxFile) { $idx = Get-Content $idxFile -Raw | ConvertFrom-Json }
else {
  $qp = Get-Page $qPage
  $orgs = @(Get-SelectOptions $qp.r.Content 'organisation')
  if ($orgs.Count -lt 5) { throw "erakondade loend tundub vigane ($($orgs.Count))" }
  $quarterly = @()
  foreach ($o in $orgs) {
    $ops = Get-AjaxOptions $qPage 'erjkquarterlyreport' 'organisation' $o.id
    foreach ($x in $ops) { $quarterly += [pscustomobject]@{ org = $o.id; orgName = $o.label; rid = $x.id; label = $x.label } }
    Write-Host ("erakond {0}: {1} aruannet" -f $o.label, @($ops).Count)
    Start-Sleep -Milliseconds 300
  }
  $ep = Get-Page $ePage
  $periods = @(Get-SelectOptions $ep.r.Content 'period')
  $events = @()
  foreach ($p in $periods) {
    $ops = Get-AjaxOptions $ePage 'erjkeventreport' 'period' $p.id
    foreach ($x in $ops) { $events += [pscustomobject]@{ period = $p.id; periodName = $p.label; rid = $x.id; label = $x.label } }
    Write-Host ("valimised {0}: {1} aruannet" -f $p.label, @($ops).Count)
    Start-Sleep -Milliseconds 300
  }
  $idx = [pscustomobject]@{ fetched = (Get-Date).ToString('s'); orgs = $orgs; periods = $periods; quarterly = $quarterly; events = $events }
  $idx | ConvertTo-Json -Depth 5 | Set-Content -Encoding utf8 $idxFile
}

# ---------- aruanded (JSON): puuduvad ja (-Recent korral) viimase aasta omad
$minYear = (Get-Date).Year - 1
$jobs = @()
foreach ($q in $idx.quarterly) {
  $recent = $Recent -and ([int]([regex]::Match($q.label, '(\d{4})').Groups[1].Value) -ge $minYear)
  $jobs += [pscustomobject]@{ url = "$base/api/erjk/quarterly_revenues/$($q.rid)"; file = (Join-Path $qDir "rev_$($q.rid).json"); recent = $recent }
  $jobs += [pscustomobject]@{ url = "$base/api/erjk/quarterly_expenses/$($q.rid)"; file = (Join-Path $qDir "exp_$($q.rid).json"); recent = $recent }
}
foreach ($e in $idx.events) {
  $m = [regex]::Match($e.periodName, '(\d{4})')
  $recent = $Recent -and $m.Success -and ([int]$m.Groups[1].Value -ge $minYear)
  $jobs += [pscustomobject]@{ url = "$base/api/erjk/event_reports/$($e.rid)"; file = (Join-Path $eDir "ev_$($e.rid).json"); recent = $recent }
}
$todo = @($jobs | Where-Object { $_.recent -or -not (Test-Path $_.file) })
Write-Host ("aruandeid kokku {0}, alla laadida {1}" -f $jobs.Count, $todo.Count)
$todo | ForEach-Object -ThrottleLimit 4 -Parallel {
  $j = $_
  for ($t = 0; $t -lt 4; $t++) {
    try {
      $r = Invoke-WebRequest -UseBasicParsing $j.url -TimeoutSec 90
      if ($r.Content.TrimStart().StartsWith('[') -or $r.Content.TrimStart().StartsWith('{')) { [IO.File]::WriteAllText($j.file + '.tmp', $r.Content); Move-Item -Force ($j.file + '.tmp') $j.file; break }
      throw 'pole JSON'
    } catch { Start-Sleep -Seconds (2 + 4 * $t) }
  }
  Start-Sleep -Milliseconds 150
}
$missing = @($jobs | Where-Object { -not (Test-Path $_.file) })
Write-Host ("valmis; puudu {0}" -f $missing.Count)
$missing | Select-Object -First 20 | ForEach-Object { Write-Host ("  puudu: " + $_.url) }
if ($missing.Count -gt 0) { exit 1 }
