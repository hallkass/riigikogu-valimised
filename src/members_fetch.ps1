# Erakondade liikmete nimekirjade (CSV) allalaadimine Äriregistrist.
# Kasutus: pwsh members_fetch.ps1 -Out <kaust>
# Äriregistril pole erakonnaliikmete API-t; kasutatakse erakonna lehe CSV-allalaadimist
# (https://ariregister.rik.ee/est/political_party/members/<registrikood>?download=CSV).
# Päringute vahel on 10 sekundit (Äriregistri robots.txt Crawl-delay).
param([Parameter(Mandatory = $true)][string]$Out)
$ErrorActionPreference = 'Stop'
$parties = [ordered]@{
  '80053370' = 'Eesti Keskerakond'
  '80643657' = 'Eesti Rahvuslased ja Konservatiivid'
  '80589722' = 'Eesti Rahvusliberaalid - Vabaerakond'
  '80043147' = 'Eesti Reformierakond'
  '80060022' = 'Eesti Vasakliit'
  '80040344' = 'EKRE - Eesti Konservatiivne Rahvaerakond'
  '80551335' = 'Erakond Eesti 200'
  '80223139' = 'Erakond Eestimaa Rohelised'
  '80608655' = 'Erakond Parempoolsed'
  '80243584' = 'ISAMAA Erakond'
  '80626222' = 'KOOS Erakond'
  '80052459' = 'Sotsiaaldemokraatlik Erakond'
  '80374223' = 'Rahva Ühtsuse Erakond'
}
New-Item -ItemType Directory -Force $Out | Out-Null
$ok = 0; $first = $true
foreach ($code in $parties.Keys) {
  if (-not $first) { Start-Sleep -Seconds 10 }
  $first = $false
  $file = Join-Path $Out "$code.csv"
  for ($t = 0; $t -lt 3; $t++) {
    try {
      $r = Invoke-WebRequest -UseBasicParsing "https://ariregister.rik.ee/est/political_party/members/$($code)?download=CSV" -TimeoutSec 120
      $bytes = $r.RawContentStream.ToArray()
      $head = [Text.Encoding]::UTF8.GetString($bytes, 0, [Math]::Min(200, $bytes.Length))
      if ($head -notmatch 'Eesnimi;Perekonnanimi') { throw 'pole liikmete CSV' }
      [IO.File]::WriteAllBytes($file + '.tmp', $bytes); Move-Item -Force ($file + '.tmp') $file
      $ok++
      Write-Host ("{0} {1}: {2} baiti" -f $code, $parties[$code], $bytes.Length)
      break
    } catch { Write-Host ("{0}: katse {1} ebaõnnestus: {2}" -f $code, ($t + 1), $_.Exception.Message); Start-Sleep -Seconds (15 + 15 * $t) }
  }
}
$parties.GetEnumerator() | ForEach-Object { [pscustomobject]@{ code = $_.Key; name = $_.Value } } | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $Out 'parties.json')
Write-Host ("valmis: {0} / {1} erakonda" -f $ok, $parties.Count)
if ($ok -lt $parties.Count) { exit 1 }
