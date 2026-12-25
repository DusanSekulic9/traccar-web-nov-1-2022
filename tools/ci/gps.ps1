param(
    [Parameter(Mandatory)][string]$Url,
    [Parameter(Mandatory)][Microsoft.PowerShell.Commands.WebRequestSession]$Session
)
$ErrorActionPreference = 'Stop'

$device = Invoke-RestMethod "$url/api/devices" -Method Post -ContentType 'application/json' -Body '{"name":"Local GPS","uniqueId":"localtest001"}' -WebSession $session -NoProxy
$stamp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()-120
foreach($sample in @(@('true','online'),@('','redovno'),@('false','offline'))) {
    $stamp += 20
    $params = @{id='localtest001';lat='44.8';lon='20.4';timestamp=$stamp;io16=123456}
    if ($sample[0]) {$params.ignition=$sample[0]}
    Invoke-WebRequest "$url/" -Method Post -Body $params -NoProxy -TimeoutSec 15 | Out-Null
    for($attempt=0;$attempt -lt 15;$attempt++){
        Start-Sleep -Milliseconds 350
        $list = Invoke-RestMethod "$url/api/devices" -WebSession $session -NoProxy
        $positions = Invoke-RestMethod "$url/api/positions" -WebSession $session -NoProxy
        if ($list[0].status -eq $sample[1] -and $positions[0].attributes.io16 -eq 123456) {break}
    }
    if($attempt -eq 15){throw "GPS expected $($sample[1]), got $($list[0].status) io16=$($positions[0].attributes.io16)"}
    "GPS $($list[0].status) OK"
}
$from=[DateTime]::UtcNow.AddMinutes(-10).ToString("yyyy-MM-ddTHH:mm:ssZ")
$to=[DateTime]::UtcNow.AddMinutes(1).ToString("yyyy-MM-ddTHH:mm:ssZ")
foreach ($kind in 'summary','route','events','trips','stops'){
    $file = Invoke-WebRequest "$url/api/reports/$kind/xlsx?deviceId=$($device.id)&from=$from&to=$to" -WebSession $session -NoProxy -TimeoutSec 30
    $archive = [IO.Compression.ZipArchive]::new([IO.MemoryStream]::new([byte[]]$file.Content))
    if (!($archive.Entries.FullName -match '^xl/worksheets/sheet[0-9]+.xml$')) {throw "No worksheet in $kind"}
    $ss=$archive.GetEntry('xl/sharedStrings.xml')
    $reader=[IO.StreamReader]::new($ss.Open())
    $strings=([xml]$reader.ReadToEnd()).sst.si
    $reader.Dispose()
    $values=@(foreach($sheet in $archive.Entries|Where-Object {$_.FullName -match '^xl/worksheets/sheet\d+.xml$'}){
        $reader=[IO.StreamReader]::new($sheet.Open())
        $cells=([xml]$reader.ReadToEnd()).worksheet.sheetData.row.c
        $reader.Dispose()
        foreach($cell in $cells){if($cell.t -eq 's'){$strings[[int]$cell.v].InnerText}else{$cell.v}}
    })
    if ($values -notcontains 'Local GPS' -or ($values -match '\$\{')) {throw "Invalid data in $kind"}
    if ($kind -eq 'route' -and !($values -match 'io16=123456')) {throw 'io16 missing'}
    $archive.Dispose()
    "Excel $kind OK"
}

$tracker=Invoke-RestMethod "$url/api/devices" -Method Post -ContentType 'application/json' -Body '{"name":"Local H02","uniqueId":"4970105243"}' -WebSession $session -NoProxy
$time=[DateTime]::UtcNow.AddMinutes(-2)
foreach ($transport in 'TCP','Reconnect','UDP'){
    $time=$time.AddSeconds(10)
    $payload=[Text.Encoding]::ASCII.GetBytes("*HQ,4970105243,V1,$($time.ToString('HHmmss')),A,2235.1777,N,11357.8913,E,000.27,235,$($time.ToString('ddMMyy')),FFFFFBFF,460,11,d18e105,7752,6#")
    if ($transport -eq 'UDP'){
        $client=[Net.Sockets.UdpClient]::new()
        $client.Send($payload,$payload.Length,'127.0.0.1',15013) | Out-Null
    } else {
        $client=[Net.Sockets.TcpClient]::new('127.0.0.1',15013)
        $client.GetStream().Write($payload,0,$payload.Length)
    }
    try {
        for ($i=0;$i -lt 15;$i++){
            Start-Sleep -Milliseconds 300
            $pos=Invoke-RestMethod "$url/api/positions?deviceId=$($tracker.id)" -NoProxy -WebSession $session
            if($pos[0].protocol -eq 'h02' -and ([datetime]$pos[0].fixTime).ToUniversalTime().ToString('HHmmss') -eq $time.ToString('HHmmss')){break}
        }
        if ($i -eq 15) {throw "H02 $transport missing"}
        "H02 $transport OK"
    } finally {$client.Dispose()}
}
