# Run from the backend root after assembling the server and compiling web/app.min.js.
$ErrorActionPreference = 'Stop'
$url = 'http://127.0.0.1:18082'
$log = Join-Path (Resolve-Path build) 'ci'
$process = Start-Process java -ArgumentList '-Dfile.encoding=UTF-8','-jar','target/tracker-server.jar','traccar-web/tools/ci/server.xml' `
    -PassThru -NoNewWindow -RedirectStandardOutput "$log-stdout.log" -RedirectStandardError "$log-server.log"
try {
    for ($i = 0; $i -lt 90; $i++) {
        if ($process.HasExited) { throw 'Server exited' }
        try {
            Invoke-WebRequest "$url/api/server" -NoProxy -TimeoutSec 3 | Out-Null
            break
        } catch {
            Start-Sleep -Seconds 1
        }
    }
    if ($i -eq 90) { throw 'Server timeout' }
    foreach ($path in '/','/release.html','/app.min.js','/app.js','/lib/extjs/ext-all.js','/lib/ol/ol.js','/l10n/sr.json','/api/server') {
        $response = Invoke-WebRequest "$url$path" -NoProxy -TimeoutSec 20
        if ($response.StatusCode -ne 200 -or !$response.RawContentLength) { throw $path }
    }
    $user = Invoke-RestMethod "$url/api/session" -NoProxy -Method Post -Body @{email='admin';password='admin'} -SessionVariable session
    if (!$user.administrator) { throw 'Not authenticated' }
    $current = Invoke-RestMethod "$url/api/session" -NoProxy -WebSession $session
    if ($user.id -ne $current.id) { throw 'Session mismatch' }
    Write-Output 'Login OK'
    $single = Invoke-WebRequest "$url/api/reports/devices" -WebSession $session -NoProxy
    if ($single.RawContentLength -lt 512) {throw 'Empty single-user report'}
    $socket = [Net.WebSockets.ClientWebSocket]::new()
    $socket.Options.Cookies = $session.Cookies
    $cts = [Threading.CancellationTokenSource]::new(15000)
    try {
        $socket.ConnectAsync('ws://127.0.0.1:18082/api/socket',$cts.Token).GetAwaiter().GetResult() | Out-Null
        $buffer = [byte[]]::new(8192)
        $msg = $socket.ReceiveAsync([ArraySegment[byte]]::new($buffer),$cts.Token).GetAwaiter().GetResult()
        if ([Text.Encoding]::UTF8.GetString($buffer,0,$msg.Count) -notmatch 'positions') { throw 'Missing positions' }
        Write-Output 'WebSocket OK'
    } finally { $socket.Dispose(); $cts.Dispose() }
    foreach ($index in 1,2) {
        $body = @{name="Test $index";email="test$index@example.invalid";password=[guid]::NewGuid().ToString()} | ConvertTo-Json
        Invoke-RestMethod "$url/api/users" -Method Post -NoProxy -ContentType 'application/json' -Body $body -WebSession $session | Out-Null
    }
    $report = Invoke-WebRequest "$url/api/reports/devices" -WebSession $session -NoProxy
    $zip = [IO.Compression.ZipArchive]::new([IO.MemoryStream]::new([byte[]]$report.Content))
    if (!$zip.GetEntry("xl/worksheets/sheet1.xml")) { throw 'Missing Excel worksheet' }
    $zip.Dispose()
    & "$PSScriptRoot/gps.ps1" -Url $url -Session $session
    Invoke-RestMethod "$url/api/session" -Method Delete -ContentType 'application/x-www-form-urlencoded' -NoProxy -WebSession $session
    $after = Invoke-WebRequest "$url/api/session" -WebSession $session -SkipHttpErrorCheck -NoProxy
    if ($after.StatusCode -notin 401, 404) { throw "Session still active after logout: $($after.StatusCode)" }
    Write-Output 'Excel and logout OK'
    node "$PSScriptRoot/browser.cjs"
    if ($LASTEXITCODE) { throw 'Browser checks failed' }
} catch {
    Get-Content "$log-server.log","$log-stdout.log" -Tail 25 -ErrorAction SilentlyContinue
    throw
} finally {
    if (!$process.HasExited) { $process.Kill(); $process.WaitForExit() }
    $process.Dispose()
}
