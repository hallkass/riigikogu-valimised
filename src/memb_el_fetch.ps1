# Kandidaatide erakondlik kuuluvus valimiste ajal (Riigi valimisteenistus, valimised.ee).
#  - RK 2023, EP 2024, KOV 2021, KOV 2025: avaandmete ELECTION_CANDIDATES.xml (kandidaadi <partyName>, "-" = ei ole liige)
#  - RK 2019, EP 2019, RK 2015, EP 2014: kandidaatide lehed (rida "Erakondlik kuuluvus")
# Ühekordne allalaadimine; tulemusest teeb lehe andmefaili src/memb_el.py.
# Kasutus: pwsh src/memb_el_fetch.ps1 -Out <kaust> [-Data data] [-Rk src/data2023.json]
param([Parameter(Mandatory = $true)][string]$Out, [string]$Data = 'data', [string]$Rk = 'src/data2023.json')
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
New-Item -ItemType Directory -Force $Out | Out-Null

foreach ($e in 'RK_2023', 'EP_2024', 'KOV_2021', 'KOV_2025') {
  $f = Join-Path $Out "$e.xml"
  if (Test-Path $f) { continue }
  Invoke-WebRequest -UseBasicParsing "https://opendata.valimised.ee/api/$e/ELECTION_CANDIDATES.xml" -OutFile ($f + '.tmp') -TimeoutSec 600
  Move-Item -Force ($f + '.tmp') $f
  Write-Host "$e.xml"
}

# lehe tekst kujul "silt | väärtus | silt | ..." (HTML-i elemendid eraldatud püstkriipsuga)
function Get-PageText([string]$url) {
  for ($t = 0; $t -lt 4; $t++) {
    try {
      $r = Invoke-WebRequest -UseBasicParsing $url -TimeoutSec 60
      $c = $r.Content -replace '<script[\s\S]*?</script>', '' -replace '<style[\s\S]*?</style>', ''
      $c = [System.Net.WebUtility]::HtmlDecode(($c -replace '<[^>]+>', '|'))
      return (($c -replace '[\t\r\n]+', ' ') -replace '\s*\|[\s|]*', ' | ')
    } catch {
      if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 404) { return $null }
      Start-Sleep -Seconds (2 + 3 * $t)
    }
  }
  throw "ei õnnestunud: $url"
}
$fnText = ${function:Get-PageText}.ToString()
# kandidaadi andmeplokk: "Kandidaat nr 263 | KAJA KALLAS | Nimekiri ... | Erakondlik kuuluvus: | ... | Tagasi"
function Save-Pages([string]$file, [string[]]$urls) {
  if (Test-Path $file) { Write-Host "$file on olemas"; return }
  $rows = $urls | ForEach-Object -ThrottleLimit 3 -Parallel {
    ${function:Get-PageText} = $using:fnText
    Start-Sleep -Milliseconds 150
    $u = $_; $t = Get-PageText $u
    if ($null -eq $t) { "$u`t404" }
    else {
      $i = $t.IndexOf('Kandidaat nr'); $j = if ($i -ge 0) { $t.IndexOf('Tagasi', $i) } else { -1 }
      if ($i -lt 0) { "$u`t?" } else { "$u`t" + $t.Substring($i, $(if ($j -gt $i) { $j - $i } else { [Math]::Min(1500, $t.Length - $i) })) }
    }
  }
  [IO.File]::WriteAllLines($file, [string[]]$rows, [Text.UTF8Encoding]::new($false))
  Write-Host ("{0}: {1} lehte" -f $file, $rows.Count)
}

$rkData = Get-Content -Raw -Encoding utf8 $Rk | ConvertFrom-Json
# RK 2019 ja EP 2019: lehe aadress registreerimisnumbri järgi
$nr19 = $rkData.hist.e.'2019'.c | ForEach-Object { $_[0] }
Save-Pages (Join-Path $Out 'RK_2019.tsv') ($nr19 | ForEach-Object { "https://rk2019.valimised.ee/et/candidates/candidate-$_.html" })
$ep19 = Get-Content -Raw -Encoding utf8 (Join-Path $Data 'ep2019.json') | ConvertFrom-Json
Save-Pages (Join-Path $Out 'EP_2019.tsv') ($ep19.cands | ForEach-Object { "https://ep2019.valimised.ee/et/candidates/candidate-$($_[1]).html" })

# RK 2015: kandidaatide lingid ringkondade lehtedelt (0 = üleriigilised nimekirjad)
$f15 = Join-Path $Out 'RK_2015.tsv'
if (-not (Test-Path $f15)) {
  $links = [System.Collections.Generic.HashSet[string]]::new()
  foreach ($d in 0..12) {
    Start-Sleep -Milliseconds 300
    $r = Invoke-WebRequest -UseBasicParsing "https://info.rk2015.vvk.ee/kandidaadid/$d/" -TimeoutSec 60
    [regex]::Matches($r.Content, 'href="(/kandidaadid/\d+/\d+/[^"/]+/)"') | ForEach-Object { [void]$links.Add('https://info.rk2015.vvk.ee' + $_.Groups[1].Value) }
  }
  Write-Host "RK 2015: $($links.Count) kandidaadi linki"
  Save-Pages $f15 ([string[]]$links)
}

# EP 2014: lehed /kandidaadid/1/<kandidaadi järjekorranumber>/ kuni esimese puuduvani
$f14 = Join-Path $Out 'EP_2014.tsv'
if (-not (Test-Path $f14)) {
  $rows = foreach ($p in 1..300) {
    Start-Sleep -Milliseconds 200
    $u = "https://info.ep2014.vvk.ee/kandidaadid/1/$p/"
    # viimasest kandidaadist edasi annab server vea
    try { $t = Get-PageText $u } catch { break }
    if ($null -eq $t) { break }
    $i = $t.IndexOf('Kandidaat nr'); if ($i -lt 0) { break }
    $j = $t.IndexOf('Tagasi', $i)
    "$u`t" + $t.Substring($i, $(if ($j -gt $i) { $j - $i } else { [Math]::Min(1500, $t.Length - $i) }))
  }
  [IO.File]::WriteAllLines($f14, [string[]]$rows, [Text.UTF8Encoding]::new($false))
  Write-Host ("{0}: {1} lehte" -f $f14, $rows.Count)
}
