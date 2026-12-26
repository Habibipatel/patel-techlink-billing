# Zero-dependency, Zero-Admin LAN HTTP server for Patel Techlink Integrators Billing Software
# Serves on both http://localhost:<Port>/ and http://<LAN-IP>:<Port>/
param(
  [int]$Port = 8080,
  [switch]$NoBrowser
)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$FullRoot = [System.IO.Path]::GetFullPath($Root)

# Find active local IPv4 address for display
$LanIPs = @()
try {
  [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() |
    Where-Object { $_.OperationalStatus -eq 'Up' -and $_.NetworkInterfaceType -ne 'Loopback' } |
    ForEach-Object {
      $_.GetIPProperties().UnicastAddresses |
        Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' -and -not $_.Address.ToString().StartsWith('169.254.') } |
        ForEach-Object { $LanIPs += $_.Address.ToString() }
    }
} catch {}

$Listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, $Port)
try {
  $Listener.Start()
} catch {
  Write-Host "Port $Port is busy. Trying port 8081..." -ForegroundColor Yellow
  $Port = 8081
  $Listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, $Port)
  $Listener.Start()
}

Write-Host ""
Write-Host "  ================================================================" -ForegroundColor DarkCyan
Write-Host "   Patel Techlink Integrators - Billing Software (LOCAL & WI-FI)  " -ForegroundColor Green
Write-Host "  ================================================================" -ForegroundColor DarkCyan
Write-Host "   This PC:       http://localhost:$Port/" -ForegroundColor Cyan
foreach ($ip in ($LanIPs | Select-Object -Unique)) {
  Write-Host "   Phone / Wi-Fi: http://${ip}:$Port/" -ForegroundColor Yellow
}
Write-Host "   Press Ctrl+C to stop." -ForegroundColor DarkGray
Write-Host ""

if (-not $NoBrowser) {
  Start-Process "http://localhost:$Port/"
}

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".ico"  = "image/x-icon"
  ".webp" = "image/webp"
}

function Send-HttpResponse($Stream, [int]$StatusCode, [string]$StatusText, [string]$ContentType, [byte[]]$Body) {
  $HeaderStr = "HTTP/1.1 $StatusCode $StatusText`r`n" +
               "Content-Type: $ContentType`r`n" +
               "Content-Length: $($Body.Length)`r`n" +
               "Cache-Control: no-cache`r`n" +
               "Connection: close`r`n`r`n"
  $HeaderBytes = [System.Text.Encoding]::ASCII.GetBytes($HeaderStr)
  $Stream.Write($HeaderBytes, 0, $HeaderBytes.Length)
  if ($Body.Length -gt 0) {
    $Stream.Write($Body, 0, $Body.Length)
  }
  $Stream.Flush()
}

try {
  while ($true) {
    $Client = $Listener.AcceptTcpClient()
    $Client.ReceiveTimeout = 10000
    $Client.SendTimeout = 10000
    try {
      $Stream = $Client.GetStream()
      $Ms = New-Object System.IO.MemoryStream
      $Buf = New-Object byte[] 8192
      $HeaderEnd = -1
      while ($HeaderEnd -lt 0) {
        $Read = $Stream.Read($Buf, 0, $Buf.Length)
        if ($Read -le 0) { break }
        $Ms.Write($Buf, 0, $Read)
        $RawArr = $Ms.ToArray()
        # Scan for \r\n\r\n
        for ($i = 0; $i -le $RawArr.Length - 4; $i++) {
          if ($RawArr[$i] -eq 13 -and $RawArr[$i+1] -eq 10 -and $RawArr[$i+2] -eq 13 -and $RawArr[$i+3] -eq 10) {
            $HeaderEnd = $i + 4
            break
          }
        }
        if ($Ms.Length -gt 65536) { break }
      }
      if ($HeaderEnd -lt 0) { $Client.Close(); continue }

      $AllBytes = $Ms.ToArray()
      $HeaderText = [System.Text.Encoding]::ASCII.GetString($AllBytes, 0, $HeaderEnd)
      $Lines = $HeaderText -split "`r`n"
      $ReqLine = $Lines[0] -split ' '
      if ($ReqLine.Length -lt 2) { $Client.Close(); continue }

      $Method = $ReqLine[0].ToUpper()
      $RawUrl = $ReqLine[1]
      $UrlPath = ($RawUrl -split '\?')[0]
      $RelPath = [System.Uri]::UnescapeDataString($UrlPath).TrimStart('/')

      $ContentLen = 0
      foreach ($ln in $Lines) {
        if ($ln -match '^Content-Length:\s*(\d+)') {
          $ContentLen = [int]$Matches[1]
        }
      }

      # Read remaining body if needed
      $BodyHave = $AllBytes.Length - $HeaderEnd
      if ($ContentLen -gt 0 -and $BodyHave -lt $ContentLen) {
        while ($BodyHave -lt $ContentLen) {
          $Read = $Stream.Read($Buf, 0, $Buf.Length)
          if ($Read -le 0) { break }
          $Ms.Write($Buf, 0, $Read)
          $BodyHave += $Read
        }
        $AllBytes = $Ms.ToArray()
      }

      # Shared Office Database endpoints (GET/POST /api/db -> data/office-db.json)
      if ($RelPath -eq 'api/db') {
        $DataDir = Join-Path $FullRoot 'data'
        $DbFile = Join-Path $DataDir 'office-db.json'
        $BakFile = Join-Path $DataDir 'office-db.bak.json'
        if ($Method -eq 'GET') {
          if ($RawUrl -match 'meta=1') {
            if (Test-Path $DbFile) {
              $Fi = Get-Item $DbFile
              $MetaJson = @{ available = $true; hasDb = $true; sizeKb = [Math]::Round($Fi.Length / 1024, 1); updated = $Fi.LastWriteTime.ToString('dd MMM yyyy HH:mm') } | ConvertTo-Json -Compress
            } else {
              $MetaJson = @{ available = $true; hasDb = $false } | ConvertTo-Json -Compress
            }
            Send-HttpResponse $Stream 200 "OK" "application/json; charset=utf-8" ([System.Text.Encoding]::UTF8.GetBytes($MetaJson))
          } elseif (Test-Path $DbFile) {
            Send-HttpResponse $Stream 200 "OK" "application/json; charset=utf-8" ([System.IO.File]::ReadAllBytes($DbFile))
          } else {
            Send-HttpResponse $Stream 404 "Not Found" "application/json; charset=utf-8" ([System.Text.Encoding]::UTF8.GetBytes('{"error":"No shared database yet"}'))
          }
        } elseif ($Method -eq 'POST') {
          $BodyText = if ($ContentLen -gt 0) { [System.Text.Encoding]::UTF8.GetString($AllBytes, $HeaderEnd, [Math]::Min($ContentLen, $AllBytes.Length - $HeaderEnd)) } else { '' }
          if (-not $BodyText.Trim().StartsWith('{')) {
            Send-HttpResponse $Stream 400 "Bad Request" "application/json; charset=utf-8" ([System.Text.Encoding]::UTF8.GetBytes('{"error":"Invalid JSON"}'))
          } else {
            if (-not (Test-Path $DataDir)) { New-Item -ItemType Directory -Force -Path $DataDir | Out-Null }
            if (Test-Path $DbFile) { Copy-Item $DbFile $BakFile -Force }
            [System.IO.File]::WriteAllText($DbFile, $BodyText, [System.Text.Encoding]::UTF8)
            Send-HttpResponse $Stream 200 "OK" "application/json; charset=utf-8" ([System.Text.Encoding]::UTF8.GetBytes('{"ok":true}'))
          }
        }
        $Client.Close()
        continue
      }

      # Optional CORS proxy for explicit user-configured HTTPS GSP/GST API calls
      if ($RelPath -eq 'api/gst-proxy' -and $Method -eq 'POST') {
        $BodyText = if ($ContentLen -gt 0) { [System.Text.Encoding]::UTF8.GetString($AllBytes, $HeaderEnd, [Math]::Min($ContentLen, $AllBytes.Length - $HeaderEnd)) } else { '{}' }
        $StatusCode = 200; $StatusText = 'OK'
        try {
          $ReqJson = $BodyText | ConvertFrom-Json
          $TargetUrl = [string]$ReqJson.url
          if (-not $TargetUrl.StartsWith("https://")) {
            throw "Only HTTPS API endpoints are permitted."
          }
          [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12
          $ApiMethod = if ($ReqJson.method) { [string]$ReqJson.method } else { "GET" }
          $ApiHeaders = @{}
          if ($ReqJson.headers) {
            $ReqJson.headers.PSObject.Properties | ForEach-Object {
              if ($_.Name -ne "Host" -and $_.Name -ne "Content-Length" -and $_.Name -ne "Content-Type") {
                $ApiHeaders[$_.Name] = [string]$_.Value
              }
            }
          }
          if ($ApiMethod -eq "GET") {
            $ApiResp = Invoke-RestMethod -Uri $TargetUrl -Method Get -Headers $ApiHeaders -TimeoutSec 25
          } else {
            $BodyStr = if ($ReqJson.body -ne $null) { $ReqJson.body | ConvertTo-Json -Depth 20 -Compress } else { "{}" }
            $ApiResp = Invoke-RestMethod -Uri $TargetUrl -Method Post -Headers $ApiHeaders -ContentType "application/json" -Body $BodyStr -TimeoutSec 25
          }
          $OutObj = @{ ok = $true; data = $ApiResp } | ConvertTo-Json -Depth 20 -Compress
        } catch {
          $StatusCode = 502; $StatusText = 'Bad Gateway'
          $OutObj = @{ _proxyError = $true; error = $_.Exception.Message } | ConvertTo-Json -Compress
        }
        $OutBytes = [System.Text.Encoding]::UTF8.GetBytes($OutObj)
        Send-HttpResponse $Stream $StatusCode $StatusText "application/json; charset=utf-8" $OutBytes
        $Client.Close()
        continue
      }

      if ([string]::IsNullOrEmpty($RelPath)) { $RelPath = "index.html" }
      $RelPath = $RelPath -replace '/', '\'
      $FilePath = Join-Path $FullRoot $RelPath
      $FullFile = [System.IO.Path]::GetFullPath($FilePath)

      if ($FullFile.StartsWith($FullRoot, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path $FullFile -PathType Leaf)) {
        $Ext = [System.IO.Path]::GetExtension($FullFile).ToLower()
        $ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
        $Bytes = [System.IO.File]::ReadAllBytes($FullFile)
        Send-HttpResponse $Stream 200 "OK" $ContentType $Bytes
      } else {
        $Bytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
        Send-HttpResponse $Stream 404 "Not Found" "text/plain; charset=utf-8" $Bytes
      }
    } catch {
      # Ignore aborted client connections
    } finally {
      try { $Client.Close() } catch {}
    }
  }
} finally {
  $Listener.Stop()
}
