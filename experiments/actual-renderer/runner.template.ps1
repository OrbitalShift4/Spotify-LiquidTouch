# LiquidTouch Renderer Experiment 1.3.0 — Windows PowerShell 5.1 / PowerShell 7
# Run without administrator rights. No installation, downloads or credentials.
# Read this file before running. Only sanitized statistics are written to the ZIP.
# Usage: powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\LiquidTouch-Renderer-Experiment.ps1
# Options: -SelfTest (pure privacy checks, no Spotify); -FullComparison (previous 28-phase matrix). Default: targeted modal investigation. No persistent update.
# Results: Desktop/LiquidTouch-Renderer-Experiment-YYYYMMDD-HHMMSS.zip (TEMP if no desktop).
# Automated tests: normally several minutes, longer on slow machines. Do not interact.
# Audible double beep before action prompts; successful completion has a distinct ascending triple beep; incomplete runs use descending tones.
# Trace data is summarized in memory; no raw trace is written. No data is uploaded.
# A native comparison retains the installed Spicetify theme and other extensions.
# At completion the diagnostic Spotify instance closes completely and is not relaunched.
# If canceled/crashed: quit and restart Spotify normally; this restores page-only changes.
# References: https://spicetify.app/docs/development/spotify-cli-flags
# https://chromedevtools.github.io/devtools-protocol/
[CmdletBinding()]
param([switch]$SelfTest,[switch]$FullComparison)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Version = '1.3.0-renderer-experiment'
$ExpectedBuild = '2026-12-04-alpha.3.r4'
$script:Socket = $null
$script:NextId = 0
$script:Trace = $null
$script:TraceThreads = @{}
$script:TraceDone = $false
$script:TraceLost = $false
$script:TraceActive = $false
$script:Port = 0
$script:Warnings = New-Object 'System.Collections.Generic.List[string]'
$script:Stage='startup'
$script:Failure=$null
$script:ExpectedPhases=11
if ($FullComparison) {$script:ExpectedPhases=28}
$script:PassMemory=New-Object 'System.Collections.Generic.List[object]'
$script:Results = New-Object 'System.Collections.Generic.List[object]'
$script:AllowedEvents = @('Layout','UpdateLayoutTree','RecalculateStyles','PrePaint','Paint','RasterTask','Rasterize','Layerize','Commit','DrawFrame','CompositeLayers','FunctionCall','EvaluateScript','EventDispatch','FireAnimationFrame','Animation','BeginMainThreadFrame','BeginFrame','ActivateLayerTree','SubmitCompositorFrame','GPUTask','TaskQueueManager::ProcessTaskFromWorkQueue','RunTask','ImageDecodeTask','Decode Image','PaintImage','SwapBuffers','DrawAndSwap','PipelineReporter')
function Warn([string]$Code) { $script:Warnings.Add($Code); Write-Host "Note: $Code" -ForegroundColor Yellow }
# Audible cues run only outside measured phases, before operator input or after capture.
function Write-DiagnosticCue([switch]$Complete,[switch]$Failed) {
    try {
        if ($Failed) {
            [Console]::Beep(990,180)
            [Console]::Beep(740,180)
            [Console]::Beep(440,300)
        } elseif ($Complete) {
            [Console]::Beep(740,120)
            [Console]::Beep(990,120)
            [Console]::Beep(1240,220)
        } else {
            [Console]::Beep(880,180)
            Start-Sleep -Milliseconds 70
            [Console]::Beep(880,180)
        }
        return
    } catch {
        # Some audio hosts do not implement Console.Beep.
        try {
            if ($Failed) { [System.Media.SystemSounds]::Hand.Play() }
            elseif ($Complete) { [System.Media.SystemSounds]::Asterisk.Play() }
            else { [System.Media.SystemSounds]::Exclamation.Play() }
            return
        } catch {
            Write-Host ([string][char]7) -NoNewline
        }
    }
}
function Read-DiagnosticAction([string]$Prompt,[switch]$Complete) {
    Write-DiagnosticCue -Complete:$Complete
    return (Read-Host $Prompt)
}
function Set-ExperimentStage([string]$Stage) {
    $script:Stage=$Stage
    Write-Host "  Setup: $Stage"
}
function Safe-Failure($Record) {
    $code=[string]$Record.Exception.Message
    if ($code -cnotmatch '^(CDP_METHOD_FAILED:[A-Za-z.]+|CDP_NOT_CONNECTED|CDP_CLOSED|CDP_MESSAGE_LIMIT|PAGE_EXPRESSION_FAILED|ORIGINAL_R4_RECONNECT_TIMEOUT|ORIGINAL_R4_NOT_CONFIRMED|R4_PROFILE_API_NOT_AVAILABLE|UNKNOWN_EXPERIMENT|EXPERIMENT_PAYLOAD_HASH_MISMATCH|EXPERIMENT_SOURCE_EVALUATION_FAILED|EXPERIMENT_MOUNT_FAILED|EXPERIMENT_NOT_ACTIVE|LT_NOT_READY|LIBRARY_NOT_READY|SWIPE_DID_NOT_COMMIT|CONTROL_NOT_VISIBLE|SWIPE_START_OBSTRUCTED|NO_LIVE_PAGE_PREVIEW|PLAYER_DID_NOT_OPEN|PLAYER_DID_NOT_CLOSE|NO_PARTIAL_PLAYER_REVEAL|MODAL_PROBE_RESTORE_FAILED|NO_CURRENT_TRACK|ROUTE_NOT_CONFIRMED|PHASE_FILE_WRITE_FAILED|SAMPLER_FAILED_TO_START|CDP_CONNECTION_LOST|SPOTIFY_NOT_VISIBLE|NO_LISTENER|NON_LOOPBACK_LISTENER|NOT_SPOTIFY_LISTENER|UNSAFE_WEBSOCKET|CDP_HTTP_FAILED)$') {$code='UNCLASSIFIED_EXCEPTION'}
    return @{stage=$script:Stage;code=$code;exception_type=$Record.Exception.GetType().Name;hresult=$Record.Exception.HResult;script_line=$Record.InvocationInfo.ScriptLineNumber}
}
function Save-Json($Value,[string]$Name) {
    ConvertTo-Json -InputObject $Value -Depth 12 | Set-Content -LiteralPath (Join-Path $script:Out $Name) -Encoding UTF8
}
function Clean-Hardware([object]$Value) {
    if ($null -eq $Value) { return $null }
    $s = [string]$Value
    if ($s.Length -gt 220 -or $s -match '[\r\n@\\]|https?:|spotify:|file:|/Users/|/home/') { return '[omitted]' }
    return $s
}
function Add-TraceEvent($e) {
    if ($e.ph -eq 'M' -and $e.name -eq 'thread_name') {
        $n=[string]$e.args.name
        $role=switch -Regex ($n) {
            '^CrRendererMain$' {'renderer-main';break}
            '^CrGpuMain$' {'gpu-main';break}
            '^CrBrowserMain$' {'browser-main';break}
            '^CompositorTileWorker' {'tile-worker';break}
            '^Compositor' {'compositor';break}
            '^VizCompositor' {'viz-compositor';break}
            '^ThreadPool' {'thread-pool';break}
            default {'other'}
        }
        $script:TraceThreads["$([int]$e.pid):$([int]$e.tid)"]=$role
        return
    }
    if ($e.ph -ne 'X' -or $script:AllowedEvents -cnotcontains $e.name) { return }
    if ($null -eq $e.dur -or $e.dur -lt 0) { return }
    $key = "$([int]$e.pid):$([int]$e.tid):$($e.name)"
    if (-not $script:Trace.ContainsKey($key)) {
        if ($script:Trace.Count -ge 5000) { $script:TraceLost = $true; return }
        $script:Trace[$key] = @{pid=[int]$e.pid;tid=[int]$e.tid;event=[string]$e.name;count=0;duration_ms=0.0;thread_cpu_ms=0.0;thread_cpu_count=0;max_ms=0.0}
    }
    $a = $script:Trace[$key]; $ms = [double]$e.dur/1000
    $a.count++; $a.duration_ms += $ms
    $a.max_ms = [Math]::Max($a.max_ms,$ms)
    if ($null -ne $e.tdur -and $e.tdur -ge 0) { $a.thread_cpu_ms += [double]$e.tdur/1000; $a.thread_cpu_count++ }
}
function Handle-Event($m) {
    if ($m.method -eq 'Tracing.dataCollected' -and $null -ne $script:Trace) { foreach ($e in $m.params.value) { Add-TraceEvent $e } }
    elseif ($m.method -eq 'Tracing.tracingComplete') { $script:TraceDone = $true; if ($m.params.dataLossOccurred) { $script:TraceLost = $true } }
}
function Check-Listener {
    $ls = @(Get-NetTCPConnection -State Listen -LocalPort $script:Port -ErrorAction SilentlyContinue)
    if (!$ls.Count) { return $false }
    foreach ($l in $ls) {
        if ($l.LocalAddress -notin @('127.0.0.1','::1')) { throw 'NON_LOOPBACK_LISTENER' }
        $p = Get-Process -Id $l.OwningProcess -ErrorAction SilentlyContinue
        if (!$p -or $p.ProcessName -ne 'Spotify') { throw 'NOT_SPOTIFY_LISTENER' }
    }
    return $true
}
function Get-LocalJson([string]$Path) {
    if (!(Check-Listener)) { throw 'NO_LISTENER' }
    $req=[Net.HttpWebRequest]::Create("http://127.0.0.1:$script:Port/$Path")
    $req.Proxy=$null;$req.AllowAutoRedirect=$false;$req.Timeout=5000;$req.ReadWriteTimeout=5000
    $response=$req.GetResponse()
    try {if ([int]$response.StatusCode -ne 200) {throw 'CDP_HTTP_FAILED'}
        $reader=[IO.StreamReader]::new($response.GetResponseStream())
        try {return ($reader.ReadToEnd() | ConvertFrom-Json)} finally {$reader.Dispose()}
    } finally {$response.Dispose()}
}
function Open-Socket([string]$Endpoint) {
    if (!(Check-Listener)) { throw 'NO_LISTENER' }
    $uri = [Uri]$Endpoint
    if ($uri.Scheme -ne 'ws' -or $uri.Host -notin @('127.0.0.1','localhost','[::1]') -or $uri.Port -ne $script:Port -or $uri.UserInfo) { throw 'UNSAFE_WEBSOCKET' }
    # Always dial the verified IPv4 loopback listener; never follow a redirected address.
    $safeUri = [Uri]("ws://127.0.0.1:$script:Port"+$uri.PathAndQuery)
    $ws = New-Object System.Net.WebSockets.ClientWebSocket
    $ws.Options.Proxy = [System.Net.GlobalProxySelection]::GetEmptyWebProxy()
    $cts = New-Object System.Threading.CancellationTokenSource
    $cts.CancelAfter(8000)
    try { [void]$ws.ConnectAsync($safeUri,$cts.Token).GetAwaiter().GetResult() } catch { $ws.Dispose(); throw } finally { $cts.Dispose() }
    return $ws
}
function Read-Message($Ws,$Token) {
    $buffer = New-Object byte[] 65536
    $stream = New-Object System.IO.MemoryStream
    try {
        do {
            $r = $Ws.ReceiveAsync([ArraySegment[byte]]::new($buffer),$Token).GetAwaiter().GetResult()
            if ($r.MessageType -eq [System.Net.WebSockets.WebSocketMessageType]::Close) { throw 'CDP_CLOSED' }
            $stream.Write($buffer,0,$r.Count)
            if ($stream.Length -gt 33554432) { throw 'CDP_MESSAGE_LIMIT' }
        } until ($r.EndOfMessage)
        return ([Text.Encoding]::UTF8.GetString($stream.ToArray()) | ConvertFrom-Json)
    } finally { $stream.Dispose() }
}
function Cdp([string]$Method,$Params=@{},$Ws=$script:Socket,[int]$Timeout=12000) {
    if (!$Ws -or $Ws.State -ne [System.Net.WebSockets.WebSocketState]::Open) { throw 'CDP_NOT_CONNECTED' }
    $script:NextId++; $id = $script:NextId
    $bytes = [Text.Encoding]::UTF8.GetBytes((@{id=$id;method=$Method;params=$Params} | ConvertTo-Json -Depth 12 -Compress))
    $cts = New-Object System.Threading.CancellationTokenSource
    $cts.CancelAfter($Timeout)
    try {
        [void]$Ws.SendAsync([ArraySegment[byte]]::new($bytes),[System.Net.WebSockets.WebSocketMessageType]::Text,$true,$cts.Token).GetAwaiter().GetResult()
        do {
            $m = Read-Message $Ws $cts.Token
            if ($m.id -eq $id) {
                if ($m.error) { throw "CDP_METHOD_FAILED:$Method" }
                return $m.result
            }
            Handle-Event $m
        } while ($true)
    } finally { $cts.Dispose() }
}
function Eval-Js([string]$Expression) {
    $r = Cdp 'Runtime.evaluate' @{expression=$Expression;returnByValue=$true;awaitPromise=$true}
    if ($r.exceptionDetails) { throw 'PAGE_EXPRESSION_FAILED' }
    return $r.result.value
}
function Wait-Page([string]$Expression,[int]$Seconds=15) {
    $timer = [Diagnostics.Stopwatch]::StartNew()
    do {
        if (Eval-Js $Expression) { return $true }
        Start-Sleep -Milliseconds 200
    } while ($timer.Elapsed.TotalSeconds -lt $Seconds)
    return $false
}
function State {
    # Do not return the full LiquidTouch diagnostics object: it contains routes/preferences/media.
    Eval-Js @'
(()=>{const d=window.LiquidTouch?.diagnostics?.()||{},p=d.preferences||{};return {
 build:/^[0-9-]+-alpha\.[0-9]+\.r[0-9]+$/.test(d.build||"")?d.build:null,
 mounted:d.phase==="mounted",enabled:!!d.enabled,active:document.body.classList.contains("lt-active"),
 page:["home","search","library"].includes(document.body.dataset.ltPage)?document.body.dataset.ltPage:null,
 playerOpen:!!document.querySelector("#lt-now-playing")?.open,playerReady:!!d.playerDataReady,
 playerPhase:["open","closed","opening","closing"].includes(d.playerPhase)?d.playerPhase:null,
 preview:!!document.querySelector(".lt-page-preview"),nativeMainContentVisibility:(()=>{const n=document.querySelector("[data-lt-native=main]");return n?getComputedStyle(n).contentVisibility:null})(),reveal:Number.isFinite(d.playerReveal)?d.playerReveal:null,
 width:innerWidth,height:innerHeight,dpr:devicePixelRatio,visible:!document.hidden,focused:document.hasFocus(),
 textScale:Number(p.textScale)||null,uiScale:Number(p.uiScale)||null,lowMemory:!!p.lowMemory,
 reduceMotion:!!p.reduceMotion,playing:typeof Spicetify?.Player?.isPlaying==="function"?!!Spicetify.Player.isPlaying():null
};})()
'@
}
function Performance-Metrics {
    try {
        $result = Cdp 'Performance.getMetrics'
        $o = @{}
        foreach ($m in $result.metrics) {
            if ($m.name -in @('TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration','LayoutCount','RecalcStyleCount','JSHeapUsedSize','JSHeapTotalSize','Nodes','Documents','Frames')) { $o[$m.name] = [double]$m.value }
        }
        return $o
    } catch { return @{} }
}
function Set-Phase([string]$Name) {
    for ($attempt=0;$attempt -lt 10;$attempt++) {
        try {[IO.File]::WriteAllText($script:PhaseFile,$Name);return} catch {Start-Sleep -Milliseconds 25}
    }
    throw 'PHASE_FILE_WRITE_FAILED'
}
function Begin-Frames {
    [void](Eval-Js @'
(()=>{const k="__ltLocalDiagnosticFrames";if(window[k])window[k].running=false;const s=window[k]={running:true,values:[],last:null};function tick(t){if(!s.running)return;if(s.last!==null&&s.values.length<10000)s.values.push(t-s.last);s.last=t;requestAnimationFrame(tick)}requestAnimationFrame(tick);return true})()
'@)
}
function End-Frames {
    Eval-Js @'
(()=>{const k="__ltLocalDiagnosticFrames",s=window[k];if(!s)return null;s.running=false;delete window[k];const x=s.values.sort((a,b)=>a-b),q=p=>x.length?x[Math.min(x.length-1,Math.floor(p*x.length))]:null;return {count:x.length,p50_ms:q(.5),p95_ms:q(.95),p99_ms:q(.99),max_ms:q(1),over_33ms:x.filter(x=>x>33.4).length,over_50ms:x.filter(x=>x>50).length,intervals_ms_sorted:x}})()
'@
}
function Start-Trace {
    $script:Trace=@{}; $script:TraceThreads=@{}; $script:TraceDone=$false; $script:TraceLost=$false
    try {
        [void](Cdp 'Tracing.start' @{categories='devtools.timeline,cc,benchmark,gpu,disabled-by-default-devtools.timeline';options='record-until-full';transferMode='ReportEvents'})
        $script:TraceActive=$true
        return $true
    } catch { Warn 'TRACE_UNAVAILABLE'; return $false }
}
function Stop-Trace {
    if (!$script:TraceActive) { return $null }
    try {
        [void](Cdp 'Tracing.end' @{} $script:Socket 30000)
        $cts=New-Object System.Threading.CancellationTokenSource; $cts.CancelAfter(30000)
        try { while (!$script:TraceDone) { Handle-Event (Read-Message $script:Socket $cts.Token) } } finally { $cts.Dispose() }
        return @{complete=$script:TraceDone;data_loss=$script:TraceLost;thread_roles=$script:TraceThreads;events=@($script:Trace.Values | Sort-Object pid,tid,event)}
    } catch { Warn 'TRACE_INCOMPLETE'; return @{complete=$false;data_loss=$true;thread_roles=$script:TraceThreads;events=@($script:Trace.Values)} }
    finally { $script:TraceActive=$false }
}
function Touch([string]$Type,[double]$X=0,[double]$Y=0) {
    $points=@()
    if ($Type -in @('touchStart','touchMove')) { $points=@(@{x=[Math]::Round($X,1);y=[Math]::Round($Y,1);id=1}) }
    [void](Cdp 'Input.dispatchTouchEvent' @{type=$Type;touchPoints=$points})
}
function Tap-Selector([string]$Selector) {
    # Selectors are fixed in this script, never supplied by the page.
    $literal=ConvertTo-Json -InputObject $Selector -Compress
    $p=Eval-Js "(()=>{const n=document.querySelector($literal);if(!n)return null;const r=n.getBoundingClientRect();if(r.width<2||r.height<2)return null;let x=r.x+r.width/2,y=r.y+r.height/2;return n.contains(document.elementFromPoint(x,y))?{x,y}:null})()"
    if (!$p) { throw 'CONTROL_NOT_VISIBLE' }
    Touch 'touchStart' $p.x $p.y
    Touch 'touchEnd'
}
function Go-Route([string]$Route) {
    if ($Route -notin @('/','/search')) { throw 'INVALID_ROUTE' }
    [void](Eval-Js "(()=>{Spicetify.Platform.History.push('$Route');return true})()")
    if (!(Wait-Page "Spicetify.Platform.History.location?.pathname==='$Route'" 8)) {throw 'ROUTE_NOT_CONFIRMED'}
    Start-Sleep -Milliseconds 1500
}
function Home-Library {
    if (!(Wait-Page '!!document.querySelector("#lt-mini-open") && document.body.classList.contains("lt-active")')) { throw 'LT_NOT_READY' }
    if ((State).playerOpen) { Tap-Selector '#lt-now-playing [data-action=closePlayer]'; Start-Sleep -Milliseconds 800 }
    Tap-Selector '.lt-nav [data-action=library]'
    if (!(Wait-Page 'document.body.dataset.ltPage==="library"')) { throw 'LIBRARY_NOT_READY' }
    Start-Sleep -Milliseconds 900
}
function Single-Held-Swipe {
    $s=State; $x=$s.width*.24; $y=$s.height*.50
    $ok=Eval-Js "(()=>{const e=document.elementFromPoint($([int]$x),$([int]$y));return !!e&&!e.closest('input,textarea,[contenteditable=true],.lt-dialog,.lt-caption-buttons,.lt-keyboard')})()"
    if (!$ok) { throw 'SWIPE_START_OBSTRUCTED' }
    Touch 'touchStart' $x $y
    try {
        for ($i=1;$i -le 24;$i++) {
            $dx=$s.width*(.08+.20*(.5-.5*[Math]::Cos($i/24*4*[Math]::PI)))
            Touch 'touchMove' ($x+$dx) $y; Start-Sleep -Milliseconds 16
        }
        $held=State
        if (!$held.preview) { throw 'NO_LIVE_PAGE_PREVIEW' }
        return @{preview=$held.preview;page=$held.page;nativeContentVisibility=$held.nativeMainContentVisibility}
    } finally { Touch 'touchCancel'; Start-Sleep -Milliseconds 700 }
}
function Committed-Swipes {
    $s=State; $y=$s.height*.50
    $destinations=@('search','library','search','library')
    foreach ($dest in $destinations) {
        if ($dest -eq 'search') {$a=.24;$b=.78} else {$a=.78;$b=.24}
        Touch 'touchStart' ($s.width*$a) $y
        $ended=$false
        try { for ($i=1;$i -le 12;$i++) { Touch 'touchMove' ($s.width*($a+($b-$a)*$i/12)) $y; Start-Sleep -Milliseconds 16 }; Touch 'touchEnd';$ended=$true }
        finally { if (!$ended) {try { Touch 'touchCancel' } catch {}} }
        if (!(Wait-Page "document.body.dataset.ltPage==='$dest'" 5)) { throw 'SWIPE_DID_NOT_COMMIT' }
        Start-Sleep -Milliseconds 650
    }
    return @{committed=4}
}
function Player-ModalProof {
    Eval-Js '(()=>{const d=document.querySelector("#lt-now-playing");return {native_modal:!!d?.matches(":modal"),close_button_focused:document.activeElement===d?.querySelector("[data-action=closePlayer]")}})()'
}
function Player-Cycles {
    $modalProof=@()
    if (!(State).playerReady) { throw 'NO_CURRENT_TRACK' }
    for ($i=0;$i -lt 3;$i++) {
        Tap-Selector '#lt-mini-open'
        if (!(Wait-Page 'window.LiquidTouch.diagnostics().playerPhase==="open"' 8)) { throw 'PLAYER_DID_NOT_OPEN' }
        $modalProof+=Player-ModalProof
        Start-Sleep -Milliseconds 500
        Tap-Selector '#lt-now-playing [data-action=closePlayer]'
        if (!(Wait-Page '!document.querySelector("#lt-now-playing").open' 8)) { throw 'PLAYER_DID_NOT_CLOSE' }
        Start-Sleep -Milliseconds 600
    }
    return @{cycles=3;modal_proof=$modalProof}
}
function Single-Held-Player {
    if (!(State).playerReady) { throw 'NO_CURRENT_TRACK' }
    $p=Eval-Js '(()=>{const r=document.querySelector("#lt-mini-open").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,h:innerHeight}})()'
    Touch 'touchStart' $p.x $p.y
    try {
        for ($i=1;$i -le 16;$i++) { Touch 'touchMove' $p.x ($p.y-$p.h*.34*$i/16); Start-Sleep -Milliseconds 16 }
        $s=State
        if (!$s.playerOpen -or $s.reveal -le 0 -or $s.reveal -ge 1) { throw 'NO_PARTIAL_PLAYER_REVEAL' }
        return @{partialReveal=$s.reveal;modal_proof=(Player-ModalProof)}
    } finally { Touch 'touchCancel'; Start-Sleep -Milliseconds 700 }
}
function Held-Swipe {
    $proof=@(); for ($i=0;$i -lt 3;$i++) {$proof+=Single-Held-Swipe}
    return @{held_gestures=3;proof=$proof}
}
function Held-Player {
    $proof=@(); for ($i=0;$i -lt 3;$i++) {$proof+=Single-Held-Player}
    return @{held_gestures=3;proof=$proof}
}
function Modal-Isolation {
    # Counterbalance warmed DOM and focus state; all samples run on the original
    # instrumented R4 and are diagnostic-only, not end-user animation timings.
    $modes=@('player','player-preflush','player-focus','minimal-modal','player-nonmodal','player-preinert')
    $samples=@()
    for ($round=0;$round -lt 4;$round++) {
        for ($i=0;$i -lt $modes.Count;$i++) {
            $index=($i+$round) % $modes.Count
            if ($round % 2 -eq 1) {$index=$modes.Count-1-$index}
            $mode=$modes[$index]
            $sample=Eval-Js "window.__ltRendererExperiment.modalIsolation('$mode')"
            $samples+=@{round=$round;result=$sample}
            if (!$sample.restored) {throw 'MODAL_PROBE_RESTORE_FAILED'}
            Start-Sleep -Milliseconds 250
        }
    }
    return @{diagnostic_only=$true;samples=$samples}
}
function Matched-Routes {
    for ($i=0;$i -lt 3;$i++) { Go-Route '/search'; Go-Route '/' }
    return @{routeChanges=6}
}
function Run-Phase([string]$Name,[scriptblock]$Action,[switch]$WithTrace,[switch]$WithProfile) {
    Write-Host "  $Name"
    $result=[ordered]@{phase=$Name;trace_requested=[bool]$WithTrace;valid=$false;state_before=$null;state_after=$null;elapsed_ms=0;metrics_before=@{};metrics_after=@{};frames=$null;validation=$null;trace=$null}
    $traced=$false; $profiled=$false; $timer=[Diagnostics.Stopwatch]::new()
    try {
        $result.state_before=State
        if (!$result.state_before.visible) { throw 'SPOTIFY_NOT_VISIBLE' }
        if ($WithTrace) { $traced=Start-Trace }
        $result['probe_before']=Eval-Js 'window.__ltRendererExperiment.read()'
        [void](Eval-Js 'window.__ltRendererExperiment.reset()')
        if ($WithProfile) {try {[void](Cdp 'Profiler.enable');[void](Cdp 'Profiler.setSamplingInterval' @{interval=2000});[void](Cdp 'Profiler.start');$profiled=$true} catch {Warn 'CPU_PROFILE_UNAVAILABLE'}}
        $result.metrics_before=Performance-Metrics
        if ($Name -notmatch 'idle') { Begin-Frames }
        Set-Phase $Name; $timer.Start()
        $result.validation=& $Action
        $result.valid=$true
    } catch {
        $code=$_.Exception.Message
        if ($code -cmatch '^(NO_LIVE_PAGE_PREVIEW|NO_PARTIAL_PLAYER_REVEAL|MODAL_PROBE_RESTORE_FAILED|NO_CURRENT_TRACK|SWIPE_START_OBSTRUCTED|SWIPE_DID_NOT_COMMIT|PLAYER_DID_NOT_OPEN|PLAYER_DID_NOT_CLOSE|CONTROL_NOT_VISIBLE|ROUTE_NOT_CONFIRMED|SPOTIFY_NOT_VISIBLE|CDP_METHOD_FAILED:[A-Za-z.]+|CDP_NOT_CONNECTED)$') {$result['failure_code']=$code}
        $result['failure_detail']=Safe-Failure $_
        Warn "PHASE_FAILED:$Name"
    }
    finally {
        $timer.Stop(); Set-Phase 'between'
        $result.elapsed_ms=$timer.Elapsed.TotalMilliseconds
        if ($Name -notmatch 'idle') { try { $result.frames=End-Frames } catch {} }
        $result.metrics_after=Performance-Metrics
        try {
            $result.state_after=State
            if (!$result.state_after.visible -or $result.state_after.width -ne $result.state_before.width -or $result.state_after.height -ne $result.state_before.height -or $result.state_after.playing -ne $result.state_before.playing) {$result.valid=$false;$result['failure_code']='STATE_CHANGED_DURING_PHASE'}
        } catch {$result.valid=$false}
        if ($profiled) {
            try {$result['cpu_profile']=Summarize-Profile (Cdp 'Profiler.stop' @{} $script:Socket 30000).profile}
            catch {Warn 'CPU_PROFILE_INCOMPLETE'}
            finally {try {[void](Cdp 'Profiler.disable')} catch {}}
        }
        try {$result['probe_after']=Eval-Js 'window.__ltRendererExperiment.read()'} catch {Warn 'EXPERIMENT_PROBE_MISSING';$result.valid=$false}
        if ($traced) { $result.trace=Stop-Trace }
        $script:Results.Add($result); Save-Json @($script:Results.ToArray()) 'benchmarks.json'
        Start-Sleep -Milliseconds 900
    }
}
# A real idle sample has no injected animation frame loop. CPU is normalized to all logical CPUs.
$Sampler = {
    param($PhasePath,$StopPath,$CsvPath,$GpuPath,$GpuMemPath,$ReadyPath,$Logical)
    $ErrorActionPreference='SilentlyContinue'
    $sw=[Diagnostics.Stopwatch]::StartNew(); $prev=@{}; $roles=@{}; $lastGpu=-10000
    $out=[IO.StreamWriter]::new($CsvPath,$false,[Text.Encoding]::UTF8)
    $gpu=[IO.StreamWriter]::new($GpuPath,$false,[Text.Encoding]::UTF8)
    $gm=[IO.StreamWriter]::new($GpuMemPath,$false,[Text.Encoding]::UTF8)
    $gm.WriteLine('elapsed_ms,phase,pid,dedicated_bytes,shared_bytes,committed_bytes')
    $out.WriteLine('elapsed_ms,phase,previous_phase,pid,role,cpu_ms_delta,interval_ms,cpu_percent_total,working_set_bytes,private_bytes')
    $gpu.WriteLine('elapsed_ms,phase,pid,engine_type,engine_instance_count,max_utilization_percent,sum_engine_percent')
    try {
        [IO.File]::WriteAllText($ReadyPath,'ready')
        while (!(Test-Path -LiteralPath $StopPath)) {
            $phase=[IO.File]::ReadAllText($PhasePath); if (!$phase -or $phase -notmatch '^[a-zA-Z0-9_-]+$') {$phase='between'}
            $now=$sw.Elapsed.TotalMilliseconds
            $ps=@(Get-Process -Name Spotify -ErrorAction SilentlyContinue); $ids=@($ps | ForEach-Object {$_.Id})
            foreach ($p in $ps) {
                try {
                    $pidKey=[string]$p.Id; $startTicks=$p.StartTime.Ticks; $cpu=$p.TotalProcessorTime.TotalMilliseconds
                    if (!$roles.ContainsKey($pidKey) -or $roles[$pidKey].start -ne $startTicks) {
                        $cmd=(Get-CimInstance Win32_Process -Filter "ProcessId=$($p.Id)").CommandLine
                        $role='browser-or-other'
                        if ($cmd -match '--type=([a-zA-Z0-9_-]+)') {
                            $r=$Matches[1]
                            if ($r -in @('renderer','gpu-process','utility','crashpad-handler','zygote','broker')) {$role=$r} else {$role='other-child'}
                        }
                        $roles[$pidKey]=@{start=$startTicks;role=$role}
                        $cmd=$null
                    }
                    $delta='';$interval='';$percent='';$previousPhase=''
                    if ($prev.ContainsKey($pidKey) -and $prev[$pidKey].start -eq $startTicks) {
                        $delta=$cpu-$prev[$pidKey].cpu; $interval=$now-$prev[$pidKey].time;$previousPhase=$prev[$pidKey].phase
                        if ($interval -gt 0 -and $delta -ge 0) {$percent=100*$delta/$interval/$Logical}
                    }
                    $fmt=[Globalization.CultureInfo]::InvariantCulture
                    $line=[string]::Join(',',@($now.ToString('F1',$fmt),$phase,$previousPhase,$pidKey,$roles[$pidKey].role,([Convert]::ToString($delta,$fmt)),([Convert]::ToString($interval,$fmt)),([Convert]::ToString($percent,$fmt)),$p.WorkingSet64,$p.PrivateMemorySize64))
                    $out.WriteLine($line); $prev[$pidKey]=@{start=$startTicks;cpu=$cpu;time=$now;phase=$phase}
                } catch {}
            }
            $out.Flush()
            if ($now-$lastGpu -ge 1500) {
                $lastGpu=$now
                $group=@{}
                foreach ($g in @(Get-CimInstance -Namespace root/cimv2 -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -OperationTimeoutSec 2)) {
                    if ($g.Name -match '^pid_(\d+)_.*_engtype_([a-zA-Z0-9]+)$') {
                        $id=[int]$Matches[1];$kind=$Matches[2];if ($ids -notcontains $id) {continue}
                        $key="$id,$kind";if (!$group.ContainsKey($key)) {$group[$key]=@{n=0;max=0;sum=0}}
                        $u=[double]$g.UtilizationPercentage;$group[$key].n++;$group[$key].max=[Math]::Max($group[$key].max,$u);$group[$key].sum+=$u
                    }
                }
                foreach ($key in $group.Keys) {$a=$group[$key];$gpu.WriteLine([string]::Join(',',@([int]$now,$phase,$key,$a.n,$a.max,$a.sum)))}
                $gpu.Flush()
                $mem=@{}
                foreach ($g in @(Get-CimInstance -Namespace root/cimv2 -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory -OperationTimeoutSec 2)) {
                    if ($g.Name -match '^pid_(\d+)_') {
                        $id=[int]$Matches[1];if ($ids -notcontains $id) {continue}
                        if (!$mem.ContainsKey($id)) {$mem[$id]=@{d=0.0;s=0.0;c=0.0}}
                        $mem[$id].d+=[double]$g.DedicatedUsage;$mem[$id].s+=[double]$g.SharedUsage;$mem[$id].c+=[double]$g.TotalCommitted
                    }
                }
                foreach ($id in $mem.Keys) {$m=$mem[$id];$gm.WriteLine([string]::Join(',',@([int]$now,$phase,$id,[long]$m.d,[long]$m.s,[long]$m.c)))}
                $gm.Flush()
            }
            Start-Sleep -Milliseconds 450
        }
    } finally {$out.Dispose();$gpu.Dispose();$gm.Dispose()}
}
function Hardware-Info {
    $cpus=@(Get-CimInstance Win32_Processor -ErrorAction SilentlyContinue | ForEach-Object {
        @{name=Clean-Hardware $_.Name;cores=$_.NumberOfCores;logical=$_.NumberOfLogicalProcessors}
    })
    $gpus=@(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | ForEach-Object {
        @{name=Clean-Hardware $_.Name;driver=Clean-Hardware $_.DriverVersion;resolution_x=$_.CurrentHorizontalResolution;resolution_y=$_.CurrentVerticalResolution;refresh_hz=$_.CurrentRefreshRate}
    })
    $os=Get-CimInstance Win32_OperatingSystem -ErrorAction SilentlyContinue
    $graphicsFlags=@{}
    foreach ($f in @('disable-gpu','disable-gpu-compositing','disable-gpu-rasterization','enable-gpu-rasterization','disable-software-rasterizer','use-angle','use-gl','disable-accelerated-2d-canvas')) {
        $graphicsFlags[$f]=$false
        foreach ($p in @(Get-CimInstance Win32_Process -Filter "Name='Spotify.exe'" -ErrorAction SilentlyContinue)) {
            if ($p.CommandLine -match ('(?:^|\s)--'+[regex]::Escape($f)+'(?:=|\s|$)')) {$graphicsFlags[$f]=$true;break}
        }
    }
    return @{cpu=$cpus;gpu=$gpus;original_spotify_flag_presence=$graphicsFlags;windows_version=Clean-Hardware $os.Version;windows_build=Clean-Hardware $os.BuildNumber;logical_cpus=[Environment]::ProcessorCount;ram_bytes=([double]$os.TotalVisibleMemorySize*1024);powershell=$PSVersionTable.PSVersion.ToString()}
}
function Browser-Info($VersionResponse) {
    $o=[ordered]@{browser=Clean-Hardware ($VersionResponse.Browser -replace '^Chrome/','Chrome ' -replace '^Spotify/','Spotify ');protocol=Clean-Hardware $VersionResponse.'Protocol-Version';cdp_system_info=$null;webgl=$null}
    if ($VersionResponse.webSocketDebuggerUrl) {
        $bs=$null
        try {
            $bs=Open-Socket $VersionResponse.webSocketDebuggerUrl
            $r=Cdp 'SystemInfo.getInfo' @{} $bs
            $feature=@{}
            foreach ($k in @('2d_canvas','canvas_oop_rasterization','gpu_compositing','opengl','rasterization','webgl','webgl2','webgpu','video_decode','direct_rendering_display_compositor','vulkan','skia_graphite')) {
                if ($r.gpu.featureStatus.$k) { $feature[$k]=Clean-Hardware $r.gpu.featureStatus.$k }
            }
            $devices=@($r.gpu.devices | ForEach-Object {
                @{vendorID=$_.vendorId;deviceID=$_.deviceId;vendor=Clean-Hardware $_.vendorString;device=Clean-Hardware $_.deviceString;driver=Clean-Hardware $_.driverVersion}
            })
            $aux=@{}
            foreach ($k in @('glRenderer','glVendor','glVersion','glImplementationParts','displayType','softwareRendering','hardwareSupportsVulkan','passthroughCmdDecoder')) {
                if ($null -ne $r.gpu.auxAttributes.$k) {$aux[$k]=Clean-Hardware $r.gpu.auxAttributes.$k}
            }
            $o['cdp_system_info']=@{devices=$devices;feature_status=$feature;aux=$aux}
            try {
                $procs=Cdp 'SystemInfo.getProcessInfo' @{} $bs
                $o['cdp_processes']=@($procs.processInfo | ForEach-Object {
                    $type=if ($_.type -in @('browser','renderer','GPU','gpu','utility','other','network.mojom.NetworkService','audio.mojom.AudioService')) {$_.type} else {'other'}
                    @{pid=[int]$_.id;role=$type;cpu_seconds=[double]$_.cpuTime}
                })
            } catch { Warn 'CDP_PROCESS_INFO_UNAVAILABLE' }
        } catch { Warn 'CDP_SYSTEM_INFO_UNAVAILABLE' }
        finally { if ($bs) {$bs.Dispose()} }
    } else { Warn 'BROWSER_ENDPOINT_UNAVAILABLE' }
    try {
        $web=Eval-Js @'
(()=>{const c=document.createElement("canvas");let g=c.getContext("webgl2"),kind="webgl2";if(!g){kind="webgl";g=c.getContext("webgl")}if(!g)return{available:false};const d=g.getExtension("WEBGL_debug_renderer_info");const o={available:true,kind,vendor:d?g.getParameter(d.UNMASKED_VENDOR_WEBGL):g.getParameter(g.VENDOR),renderer:d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),version:g.getParameter(g.VERSION),maxTextureSize:g.getParameter(g.MAX_TEXTURE_SIZE)};g.getExtension("WEBGL_lose_context")?.loseContext();return o})()
'@
        if ($web.available) {$o['webgl']=@{available=$true;kind=Clean-Hardware $web.kind;vendor=Clean-Hardware $web.vendor;renderer=Clean-Hardware $web.renderer;version=Clean-Hardware $web.version;max_texture_size=$web.maxTextureSize}} else {$o['webgl']=@{available=$false}}
    } catch { Warn 'WEBGL_PROBE_UNAVAILABLE' }
    return $o
}
function Connect-Spotify {
    $running=@(Get-Process -Name Spotify -ErrorAction SilentlyContinue)
    $exe=$running | ForEach-Object {try {$_.Path} catch {}} | Where-Object {$_ -and (Test-Path -LiteralPath $_)} | Select-Object -First 1
    if (!$exe) {
        $exe=@((Join-Path $env:APPDATA 'Spotify\Spotify.exe'),(Join-Path $env:LOCALAPPDATA 'Spotify\Spotify.exe')) | Where-Object {Test-Path -LiteralPath $_} | Select-Object -First 1
    }
    if (!$exe) { Warn 'SPOTIFY_EXE_NOT_FOUND';return $false }
    $script:SpotifyExe=$exe
    Write-Host 'For automated tests, Spotify must restart once with a temporary loopback-only debugging port.'
    Write-Host 'No settings files, flags in shortcuts, extensions, accounts or firewall rules are changed.'
    $a=Read-DiagnosticAction 'Continue? [Y/N]'
    if ($a -notmatch '^(y|yes)$') {return $false}
    Write-Host 'Quit Spotify completely (including its system-tray icon), then return here.'
    [void](Read-DiagnosticAction 'Press Enter once Spotify is closed')
    if (Get-Process -Name Spotify -ErrorAction SilentlyContinue) { Warn 'SPOTIFY_STILL_RUNNING';return $false }
    $listener=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,0)
    $listener.Start();$script:Port=([Net.IPEndPoint]$listener.LocalEndpoint).Port;$listener.Stop()
    $script:LaunchTime=Get-Date
    try {Start-Process -FilePath $exe -ArgumentList @("--remote-debugging-port=$script:Port",'--remote-debugging-address=127.0.0.1');$script:Launched=$true}
    catch {Warn 'SPOTIFY_LAUNCH_FAILED';return $false}
    $found=$false
    for ($i=0;$i -lt 45;$i++) {
        try {if (Check-Listener) {$found=$true;break}} catch {
            # Do not use a listener bound outside loopback or a port owned by another process.
            Warn 'UNSAFE_DEBUG_LISTENER_CLOSE_SPOTIFY_NOW'
            Write-Host 'The diagnostic will not connect to this endpoint. Closing its Spotify instance during cleanup.' -ForegroundColor Red
            return $false
        }
        Start-Sleep -Seconds 1
    }
    if (!$found) {Warn 'CDP_PORT_NOT_AVAILABLE';return $false}
    try {
        $script:VersionResponse=Get-LocalJson 'json/version'
        $targets=@(Get-LocalJson 'json/list')
        # Ignore unrelated targets and never store target URLs, titles or IDs.
        $pages=@($targets | Where-Object {$_.type -eq 'page' -and $_.webSocketDebuggerUrl -and $_.url -match '^(https?://xpui\.app\.spotify\.com(?:/|$)|spotify:|file:///[^?#]*/xpui(?:[/.]|$))'})
        if (!$pages.Count) {
            # Some CEF versions use an alternate Spotify UI origin. Only accept a single
            # Spotify-owned page and verify R4 before doing anything else.
            $pages=@($targets | Where-Object {$_.type -eq 'page' -and $_.webSocketDebuggerUrl})
            if ($pages.Count -ne 1) {throw 'NO_UNAMBIGUOUS_SPOTIFY_PAGE'}
        }
        foreach ($page in $pages) {
            $script:Socket=Open-Socket $page.webSocketDebuggerUrl
            try {if (Wait-Page '!!window.Spicetify && !!window.LiquidTouch && window.LiquidTouch.diagnostics().phase==="mounted"' 35) {return $true}} catch {}
            $script:Socket.Dispose();$script:Socket=$null
        }
        throw 'LT_NOT_FOUND'
    } catch {Warn 'CDP_CONNECTION_OR_TARGET_FAILED';return $false}
}
# A CEF reload can destroy the old context or replace the target. Never rely on
# the original websocket after a reload. Do not store or expose target URLs.
function Find-OriginalPage([int]$Seconds=60) {
    $timer=[Diagnostics.Stopwatch]::StartNew()
    $last=$null
    do {
        try {
            $targets=@(Get-LocalJson 'json/list')
            $pages=@($targets | Where-Object {$_.type -eq 'page' -and $_.webSocketDebuggerUrl -and $_.url -match '^(https?://xpui\.app\.spotify\.com(?:/|$)|spotify:|file:///[^?#]*/xpui(?:[/.]|$))'})
            if (!$pages.Count) {
                $pages=@($targets | Where-Object {$_.type -eq 'page' -and $_.webSocketDebuggerUrl})
                if ($pages.Count -ne 1) {$pages=@()}
            }
            foreach ($page in $pages) {
                $candidate=$null
                try {
                    $candidate=Open-Socket $page.webSocketDebuggerUrl
                    $probe=Cdp 'Runtime.evaluate' @{expression='(()=>{try{return !!window.Spicetify && !window.__ltRendererReloadGuard && !window.__ltRendererExperiment && window.LiquidTouch?.diagnostics?.().build==="2026-12-04-alpha.3.r4" && window.LiquidTouch.diagnostics().phase==="mounted" && document.body?.classList.contains("lt-active")}catch{return false}})()';returnByValue=$true;awaitPromise=$false} $candidate 5000
                    if ($probe.result.value -eq $true -and !$probe.exceptionDetails) {
                        $script:Socket=$candidate;$candidate=$null
                        try {[void](Cdp 'Performance.enable')} catch {Warn 'PERFORMANCE_DOMAIN_UNAVAILABLE'}
                        return
                    }
                } catch {$last=Safe-Failure $_}
                finally {if ($candidate) {$candidate.Dispose()}}
            }
        } catch {$last=Safe-Failure $_}
        Start-Sleep -Milliseconds 400
    } while ($timer.Elapsed.TotalSeconds -lt $Seconds)
    if ($last) {$script:ReloadFailure=$last}
    throw 'ORIGINAL_R4_RECONNECT_TIMEOUT'
}
function Reload-OriginalPage {
    Set-ExperimentStage 'reload_request'
    # Schedule the reload after the command response, so context destruction
    # cannot race the response. The guard must disappear in the new document.
    [void](Eval-Js '(()=>{window.__ltRendererReloadGuard=true;setTimeout(()=>location.reload(),150);return true})()')
    if ($script:Socket) {$script:Socket.Dispose();$script:Socket=$null}
    Set-ExperimentStage 'reload_reconnect'
    Find-OriginalPage 60
    Set-ExperimentStage 'reload_verified'
    $script:Removed=$false
}
# Only processes from the same interactive session, exact executable path and
# current diagnostic launch are eligible for automatic shutdown.
function Get-ExperimentSpotifyProcesses {
    if (!$script:Launched -or !$script:SpotifyExe -or !$script:LaunchTime) {return}
    $session=[Diagnostics.Process]::GetCurrentProcess().SessionId
    foreach ($p in @(Get-Process -Name Spotify -ErrorAction SilentlyContinue)) {
        try {
            if ($p.SessionId -eq $session -and $p.Path -ieq $script:SpotifyExe -and $p.StartTime -ge $script:LaunchTime.AddSeconds(-1)) { $p }
        } catch {}
    }
}
function Close-ExperimentSpotify {
    if (!$script:Launched) {return @{attempted=$false;closed=$null;forced=$false;debug_listener_closed=$null}}
    Write-Host 'Closing the diagnostic Spotify session (no restart)...'
    $forced=$false
    foreach ($p in @(Get-ExperimentSpotifyProcesses)) {
        try {if ($p.MainWindowHandle -ne [IntPtr]::Zero) {[void]$p.CloseMainWindow()}} catch {}
    }
    for ($i=0;$i -lt 16;$i++) {
        if (@(Get-ExperimentSpotifyProcesses).Count -eq 0) {break}
        Start-Sleep -Milliseconds 500
    }
    # Spotify may minimize to its tray rather than exit on a window close.
    # Stop only matching diagnostic processes, never arbitrary processes by name.
    for ($attempt=0;$attempt -lt 3;$attempt++) {
        $remaining=@(Get-ExperimentSpotifyProcesses)
        if (!$remaining.Count) {break}
        $forced=$true
        foreach ($p in $remaining) {try {Stop-Process -InputObject $p -Force -ErrorAction Stop} catch {}}
        Start-Sleep -Milliseconds 800
    }
    $session=[Diagnostics.Process]::GetCurrentProcess().SessionId
    $closed=@(Get-Process -Name Spotify -ErrorAction SilentlyContinue | Where-Object {$_.SessionId -eq $session}).Count -eq 0
    $listenerClosed=$false
    try {$listenerClosed=!(Check-Listener)} catch {}
    if (!$closed -or !$listenerClosed) {Warn 'SPOTIFY_AUTO_CLOSE_NOT_CONFIRMED'}
    return @{attempted=$true;closed=$closed;forced=$forced;debug_listener_closed=$listenerClosed}
}
function Restore-Page {
    if ($script:Removed -and $script:Socket -and $script:Socket.State -eq 'Open') {
        try {
            Reload-OriginalPage
            $script:RestoredState=State
        } catch {Warn 'RELOAD_NOT_CONFIRMED'}
    }
}
function Remove-Ablation {
    if ($script:Socket -and $script:Socket.State -eq 'Open') {
        try {[void](Eval-Js '(()=>{document.getElementById("__ltLocalDiagnosticsAblation")?.remove();return true})()')} catch {Warn 'ABLATION_CLEANUP_REQUIRES_RESTART'}
    }
}
# The runtime payloads are built exclusively from the verified original R4
# bundle. They are loaded in the current page, never written into Spotify's
# installation, updater cache, filesystem or release channel.
$script:Payloads = __PAYLOADS__
function Get-ExperimentSource([string]$Variant) {
    $payload=$script:Payloads[$Variant]
    if (!$payload) {throw 'UNKNOWN_EXPERIMENT'}
    $bytes=[Convert]::FromBase64String($payload.gzip)
    $src=[IO.MemoryStream]::new($bytes)
    $gzip=[IO.Compression.GZipStream]::new($src,[IO.Compression.CompressionMode]::Decompress)
    $dst=[IO.MemoryStream]::new()
    try {$gzip.CopyTo($dst);$raw=$dst.ToArray()
        $sha=[Security.Cryptography.SHA256]::Create()
        try {$hash=([BitConverter]::ToString($sha.ComputeHash($raw))).Replace('-','').ToLowerInvariant()} finally {$sha.Dispose()}
        if ($hash -ne $payload.sha256) {throw 'EXPERIMENT_PAYLOAD_HASH_MISMATCH'}
        return [Text.Encoding]::UTF8.GetString($raw)
    } finally {$gzip.Dispose();$src.Dispose();$dst.Dispose()}
}
function Summarize-Profile($CpuProfileData) {
    # Never output URLs, script IDs, source text, line numbers or raw stacks.
    $allow=@('drawPagePreview','previewView','placeNavigation','setPlayerReveal','animatePlayerReveal','preparePlayer','renderBrowse','settlePageGesture','finishPageTransition','captureNativeCatalog','collectNativeEntities','refreshNative','measureNativeLayout','updateLayoutMetrics','queueCatalogRefresh','routeChanged','render','applyLyricsLayout','showKeyboard','syncNavigation','snapshotView','hideSearchPreview','showQuickSearch','updateSearchPreviewBounds','openDialog','updateTimingControls','warmAdjacentArtwork','paintPlaybackProgress','nativeTrackDetails','prefetchNextLyrics','paintQuickPreferences','loadLyrics','ltExperimentStep','(idle)','(program)','(garbage collector)')
    $names=@{};$parents=@{}
    foreach ($n in $CpuProfileData.nodes) {
        $fn=[string]$n.callFrame.functionName
        $names[[string]$n.id]=if ($allow -ccontains $fn) {$fn} else {'other-script-or-engine'}
        foreach ($child in @($n.children)) {if ($null -ne $child) {$parents[[string]$child]=[string]$n.id}}
    }
    $rows=@{}
    for ($i=0;$i -lt $CpuProfileData.samples.Count;$i++) {
        $n=$names[[string]$CpuProfileData.samples[$i]]
        if (!$n) {$n='other-script-or-engine'}
        if (!$rows.ContainsKey($n)) {$rows[$n]=@{samples=0;self_ms=0.0;inclusive_samples=0;inclusive_ms=0.0}}
        $rows[$n].samples++
        $dt=0.0;if ($i -lt $CpuProfileData.timeDeltas.Count) {$dt=[double]$CpuProfileData.timeDeltas[$i]/1000}
        $rows[$n].self_ms+=$dt
        $seen=@{};$id=[string]$CpuProfileData.samples[$i]
        for ($depth=0;$id -and $depth -lt 128;$depth++) {
            $fn=$names[$id]
            if ($fn -and $fn -ne 'other-script-or-engine' -and !$seen.ContainsKey($fn)) {
                $seen[$fn]=$true
                if (!$rows.ContainsKey($fn)) {$rows[$fn]=@{samples=0;self_ms=0.0;inclusive_samples=0;inclusive_ms=0.0}}
                $rows[$fn].inclusive_samples++;$rows[$fn].inclusive_ms+=$dt
            }
            $id=$parents[$id]
        }
    }
    return $rows
}
function Load-Experiment([string]$Variant) {
    Set-Phase 'between'
    # The first pass uses the already verified installed R4 context. All
    # subsequent passes mount in a newly verified original document.
    if ($script:HasMountedExperiment) {Reload-OriginalPage}
    Set-ExperimentStage 'verify_original'
    $s=State
    if ($s.build -ne $ExpectedBuild -or !$s.active) {throw 'ORIGINAL_R4_NOT_CONFIRMED'}
    $script:Removed=$true
    $script:HasMountedExperiment=$true
    Set-ExperimentStage 'prepare_payload'
    $payload=$script:Payloads[$Variant]
    if ($payload.css) {
        $q=ConvertTo-Json -InputObject $payload.css -Compress
        [void](Eval-Js "(()=>{const s=document.createElement('style');s.id='__ltLocalDiagnosticsAblation';s.textContent=$q;document.head.appendChild(s);return !!s.sheet})()")
    }
    $js=Get-ExperimentSource $Variant
    Set-ExperimentStage 'check_profile_api'
    # Source is a local literal IIFE, not downloaded or remotely supplied.
    if (!(Eval-Js '!!window[Symbol.for("LiquidTouch.profileStorage")]')) {throw 'R4_PROFILE_API_NOT_AVAILABLE'}
    Set-ExperimentStage 'evaluate_payload'
    $evalResult=Cdp 'Runtime.evaluate' @{expression=$js;returnByValue=$true;awaitPromise=$false;allowUnsafeEvalBlockedByCSP=$true} $script:Socket 30000
    if ($evalResult.exceptionDetails) {throw 'EXPERIMENT_SOURCE_EVALUATION_FAILED'}
    Set-ExperimentStage 'wait_mount'
    if (!(Wait-Page '!!window.__ltRendererExperiment && window.__ltRendererExperiment.read().ready && window.LiquidTouch.diagnostics().phase==="mounted"' 45)) {throw 'EXPERIMENT_MOUNT_FAILED'}
    if (!(State).active) {throw 'EXPERIMENT_NOT_ACTIVE'}
    Start-Sleep -Seconds 6
    Set-ExperimentStage 'warmup_route'
    Go-Route '/'
    # Warm the same owned pages to reduce cold-mount bias before every variant.
    Set-ExperimentStage 'warmup_gestures'
    Home-Library
    [void](Committed-Swipes)
    Home-Library
}
# Normalize JS heap between passes, never during a measured gesture. Record
# natural pre-GC and post-GC memory so delayed collection cannot masquerade as
# a leak or improvement. No process trimming or cache deletion is performed.
function Read-PassMemory {
    $processes=@(Get-ExperimentSpotifyProcesses)
    $private=0.0;$working=0.0
    foreach($p in $processes){try{$private+=$p.PrivateMemorySize64;$working+=$p.WorkingSet64}catch{}}
    return @{metrics=(Performance-Metrics);private_bytes=$private;working_set_bytes=$working;process_count=$processes.Count}
}
function Record-PassMemory([string]$Label,[string]$Point) {
    Set-Phase 'between'
    Set-ExperimentStage "memory_$Point"
    $before=Read-PassMemory
    $collected=$false
    try {[void](Cdp 'HeapProfiler.collectGarbage' @{} $script:Socket 30000);$collected=$true}
    catch {Warn 'HEAP_COLLECTION_UNAVAILABLE'}
    Start-Sleep -Milliseconds 700
    $after=Read-PassMemory
    $script:PassMemory.Add(@{pass=$Label;point=$Point;gc_completed=$collected;before=$before;after=$after})
    Save-Json @($script:PassMemory.ToArray()) 'pass-memory.json'
}
function Run-ExperimentPass([string]$Variant,[string]$Label,[string[]]$Tests,[switch]$WithCpuProfile,[switch]$WithTrace) {
    $script:CurrentPass=$Label
    Write-Host "Experiment $Label ($Variant)"
    Load-Experiment $Variant
    Record-PassMemory $Label 'start'
    foreach ($test in $Tests) {
        Set-ExperimentStage "prepare_$test"
        Home-Library
        $action=switch ($test) {
            'held_swipe' {{Held-Swipe}}
            'committed_swipes' {{Committed-Swipes}}
            'player_cycles' {{Player-Cycles}}
            'held_player' {{Held-Player}}
        }
        $phase="${Label}_$test"
        Set-ExperimentStage "benchmark_$test"
        if ($WithCpuProfile) {Run-Phase $phase $action -WithProfile}
        elseif ($WithTrace) {Run-Phase $phase $action -WithTrace}
        else {Run-Phase $phase $action}
        if ($script:Socket.State -ne 'Open') {throw 'CDP_CONNECTION_LOST'}
    }
    Record-PassMemory $Label 'end'
}
function Run-Automated {
    $initial=State
    Save-Json $initial 'initial-state.json'
    if ($initial.build -ne $ExpectedBuild -or !$initial.active) {Warn 'R4_ACTIVE_BUILD_NOT_CONFIRMED';return}
    Write-Host 'This experiment temporarily mounts R4 source variants in memory. No settings are changed intentionally, no updater is used, and Spotify reloads to the installed R4 afterward.'
    Write-Host 'Keep Spotify visible at normal resolution. Select a track and keep playback state constant. Do not touch the interface during tests.'
    [void](Read-DiagnosticAction 'Bring Spotify to the foreground after pressing Enter (5 seconds)')
    Start-Sleep -Seconds 5
    Save-Json (Browser-Info $script:VersionResponse) 'graphics.json'
    try {[void](Cdp 'Performance.enable')} catch {Warn 'PERFORMANCE_DOMAIN_UNAVAILABLE'}
    $script:InitialRoute=Eval-Js '(()=>{const p=Spicetify.Platform.History.location?.pathname;return typeof p==="string"&&p.startsWith("/")?p:null})()'
    $all=@('held_swipe','committed_swipes','player_cycles','held_player')
    $nav=@('held_swipe','committed_swipes')
    $player=@('player_cycles','held_player')
    if (!$FullComparison) {
        Run-ExperimentPass 'base' 'base_a' $player
        Run-ExperimentPass 'modal-focus' 'focus_a' $player
        Run-ExperimentPass 'modal-focus' 'focus_b' $player
        Run-ExperimentPass 'base' 'base_b' $player
        Run-ExperimentPass 'modal-focus' 'trace_focus' @('held_player') -WithTrace
        Run-ExperimentPass 'base' 'trace_base' @('held_player') -WithTrace
        $script:CurrentPass='modal_isolation'
        Home-Library
        Set-ExperimentStage 'benchmark_modal_isolation'
        Run-Phase 'modal_isolation' {Modal-Isolation}
        return
    }
    Run-ExperimentPass 'base' 'base_a' $all
    Run-ExperimentPass 'player-prep' 'player_prep' $player
    Run-ExperimentPass 'player-paint' 'player_paint' $player
    Run-ExperimentPass 'player-focused' 'player_focused' $player
    Run-ExperimentPass 'local-colors' 'local_colors' $nav
    Run-ExperimentPass 'refined' 'refined_a' $all
    Run-ExperimentPass 'base' 'base_b' $all
    Run-ExperimentPass 'refined' 'refined_b' $all
    # Separate attribution runs: not included in unprofiled comparisons.
    Run-ExperimentPass 'base' 'profile_base' @('committed_swipes','held_player') -WithCpuProfile
    Run-ExperimentPass 'refined' 'profile_refined' @('committed_swipes','held_player') -WithCpuProfile
}
# Pure privacy regression test; runs without Spotify or Windows APIs.
if ($SelfTest) {
    $script:Trace=@{}
    Add-TraceEvent ([pscustomobject]@{ph='X';name='Paint';pid=12;tid=34;dur=2500;tdur=900;args=@{url='https://secret.example/token';title='SECRET_TITLE'}})
    Add-TraceEvent ([pscustomobject]@{ph='X';name='SECRET_TITLE';pid=12;tid=34;dur=100})
    $j=ConvertTo-Json $script:Trace -Depth 6
    if ($script:Trace.Count -ne 1 -or $j -match 'SECRET|secret|token' -or $script:Trace['12:34:Paint'].duration_ms -ne 2.5 -or $script:Trace['12:34:Paint'].thread_cpu_ms -ne .9) {throw 'SELF_TEST_FAILED'}
    if ((Clean-Hardware 'https://example.com/secret') -ne '[omitted]') {throw 'SELF_TEST_FAILED'}
    $sample=[pscustomobject]@{nodes=@([pscustomobject]@{id=1;callFrame=@{functionName='renderBrowse';url='https://secret.invalid'}},[pscustomobject]@{id=2;callFrame=@{functionName='secretTitle';url='https://secret.invalid'}});samples=@(1,2);timeDeltas=@(1000,2000)}
    $pr=Summarize-Profile $sample
    if ($pr.renderBrowse.self_ms -ne 1 -or $pr['other-script-or-engine'].self_ms -ne 2 -or (ConvertTo-Json $pr -Depth 6) -match 'secret') {throw 'PROFILE_PRIVACY_TEST_FAILED'}
    foreach ($key in $script:Payloads.Keys) {if (!(Get-ExperimentSource $key).Contains('__ltRendererExperiment')) {throw 'PAYLOAD_TEST_FAILED'}}
    Write-Host 'PASS: trace/profile privacy, numeric durations, and embedded payload hashes.'
    exit 0
}
if ($env:OS -ne 'Windows_NT') {throw 'Run this utility on Windows, using Windows PowerShell or PowerShell 7.'}
Write-Host "LiquidTouch Renderer Experiment $Version" -ForegroundColor Cyan
Write-Host 'Local-only diagnostic. No upload takes place. No administrator rights needed.'
Write-Host 'The report contains hardware names, driver/version information, numeric performance metrics and process/thread IDs.'
Write-Host 'It does not collect screenshots, track titles, credentials, cookies, storage, raw traces or command-line arguments.'
$confirm=Read-DiagnosticAction 'Generate a report? [Y/N]'
if ($confirm -notmatch '^(y|yes)$') {exit 0}
$base=Join-Path ([Environment]::GetFolderPath('Desktop')) ("LiquidTouch-Renderer-Experiment-"+(Get-Date -Format 'yyyyMMdd-HHmmss'))
if (!(Test-Path -LiteralPath (Split-Path $base))) {$base=Join-Path $env:TEMP ("LiquidTouch-Renderer-Experiment-"+(Get-Date -Format 'yyyyMMdd-HHmmss'))}
$script:Out=$base+'-work';New-Item -ItemType Directory -Path $script:Out | Out-Null
$control=Join-Path $script:Out 'control';New-Item -ItemType Directory -Path $control | Out-Null
$script:PhaseFile=Join-Path $control 'phase';$stop=Join-Path $control 'stop';$ready=Join-Path $control 'ready'
Set-Phase 'setup'
$script:Launched=$false;$script:LaunchTime=$null;$script:HasMountedExperiment=$false;$script:ReloadFailure=$null;$script:CurrentPass=$null;$script:Removed=$false;$script:RestoredState=$null;$script:SpotifyExe=$null;$script:InitialRoute=$null
$job=$null
try {
    Save-Json (Hardware-Info) 'hardware.json'
    $auto=$false
     $auto=Connect-Spotify
    if (!$auto -and $script:Launched) {
        Write-Host 'Automated connection unavailable; the diagnostic Spotify instance will close during cleanup.'
        Warn 'AUTOMATED_EXPERIMENT_NOT_RUN'
    }
    $job=Start-Job -ScriptBlock $Sampler -ArgumentList @($script:PhaseFile,$stop,(Join-Path $script:Out 'process-samples.csv'),(Join-Path $script:Out 'gpu-engines.csv'),(Join-Path $script:Out 'gpu-memory.csv'),$ready,[Environment]::ProcessorCount)
    for ($i=0;$i -lt 30 -and !(Test-Path $ready);$i++) {Start-Sleep -Milliseconds 500}
    if (!(Test-Path $ready)) {throw 'SAMPLER_FAILED_TO_START'}
    if ($auto) {Run-Automated} else {Warn 'AUTOMATED_EXPERIMENT_NOT_RUN'}
} catch {
    $script:Failure=Safe-Failure $_
    $script:Failure['pass']=$script:CurrentPass
    Warn 'RUN_INTERRUPTED_OR_FAILED'
    Write-Host ("Failure stage: "+$script:Failure.stage+" / "+$script:Failure.code+" / "+$script:Failure.exception_type) -ForegroundColor Red
}
finally {
    try {Set-Phase 'cleanup'} catch {}
    if ($script:TraceActive) {try {$null=Stop-Trace} catch {}}
    if ($script:Socket) {
        try {Touch 'touchCancel'} catch {}
        Remove-Ablation
        Restore-Page
        # Restore the original route in RAM only; when unknown, leave Home.
        if ($script:InitialRoute -and $script:Socket.State -eq 'Open') {
            try {$q=ConvertTo-Json -InputObject $script:InitialRoute -Compress;[void](Eval-Js "(()=>{Spicetify.Platform.History.push($q);return true})()")} catch {Warn 'ORIGINAL_ROUTE_NOT_RESTORED'}
        }
        $script:Socket.Dispose()
    }
    if ($job) {
        [IO.File]::WriteAllText($stop,'stop')
        $null=Wait-Job -Job $job -Timeout 15
        if ($job.State -eq 'Running') {Stop-Job -Job $job;Warn 'SAMPLER_STOP_TIMEOUT'}
        if ($job.State -ne 'Completed') {Warn 'SAMPLER_INCOMPLETE'}
        Remove-Job -Job $job -Force
    }
    $shutdown=Close-ExperimentSpotify
    if (Test-Path $control) {Remove-Item -LiteralPath $control -Recurse -Force}
    $gpuFile=Join-Path $script:Out 'gpu-engines.csv'
    if (!(Test-Path $gpuFile) -or @(Get-Content -LiteralPath $gpuFile -TotalCount 2).Count -lt 2) {Warn 'NO_GPU_ENGINE_SAMPLES'}
    $gmFile=Join-Path $script:Out 'gpu-memory.csv'
    if (!(Test-Path $gmFile) -or @(Get-Content -LiteralPath $gmFile -TotalCount 2).Count -lt 2) {Warn 'NO_GPU_MEMORY_SAMPLES'}
    Save-Json @($script:Results.ToArray()) 'benchmarks.json'
    $validCount=@($script:Results.ToArray() | Where-Object {$_.valid}).Count
    $allPassed=(!$script:Failure -and $validCount -eq $script:ExpectedPhases -and $script:Results.Count -eq $script:ExpectedPhases)
    if (!$allPassed) {Warn 'BENCHMARKS_INCOMPLETE'}
    Save-Json @{utility=$Version;expected_phases=$script:ExpectedPhases;recorded_phases=$script:Results.Count;valid_phases=$validCount;benchmark_complete=$allPassed;failure=$script:Failure;reload_failure=$script:ReloadFailure;expected_build=$ExpectedBuild;warnings=$script:Warnings.ToArray();restored_state=$script:RestoredState;debug_restart_required=($script:Launched -and !$shutdown.debug_listener_closed);spotify_shutdown=$shutdown;notes=@('All variants are page-local R4 source experiments. The original installation and Preview feed are unchanged.','Default matrix: two original R4 and two modal-focus passes, separate traced held-player phases, then synchronous modal-isolation ablations. Focus variant retains native showModal and restores the original target synchronously. Microbenchmark comparisons do not represent visible animation or ship-ready changes. FullComparison retains the previous 28-phase matrix. The original animation is retained.','Method timings are inclusive and overlap. CPU profile contains only allowlisted function names and numeric aggregate sample durations; unknown names are grouped. Profile runs are excluded from performance acceptance comparisons. Inclusive CPU profile names overlap; unknown functions/URLs are never recorded.','pass-memory records process totals and renderer heap before and after attempted GC outside measured phases; compare natural and retained memory separately. No GC during benchmarks.','Idle has no frame probe. Traced runs are separate from untraced runs.','Trace durations are inclusive and may overlap; tdur only where exposed.','CPU percent normalized across logical processors; individual per-process working sets may share pages.','GPU engine sums are not total GPU percent. GPU memory is summed across adapters per PID; values may overlap. Missing metrics are unavailable, not zero.','CPU intervals crossing a phase boundary are labeled previous_phase; exclude them for per-phase peak/mean comparisons.','Window must remain visible; synthetic gestures do not reproduce touch driver latency.')} 'report-info.json'
    Compress-Archive -Path (Join-Path $script:Out '*') -DestinationPath ($base+'.zip') -CompressionLevel Optimal
    if (Test-Path ($base+'.zip')) {
        Write-Host "Report saved: $base.zip" -ForegroundColor Green
        Remove-Item -LiteralPath $script:Out -Recurse -Force
        Write-Host 'Transfer the ZIP manually to your trusted PC and upload it to ChatGPT when ready.'
    } else {Write-Host "ZIP failed; sanitized files remain at $script:Out"}
    if ($shutdown.attempted -and (!$shutdown.closed -or !$shutdown.debug_listener_closed)) {
        Write-Host 'Automatic Spotify closure could not be confirmed. Quit Spotify fully if still running.' -ForegroundColor Yellow
    } elseif ($shutdown.closed) {Write-Host 'Spotify is closed. It will not restart.' -ForegroundColor Green}
    if ($allPassed -and (Test-Path ($base+'.zip')) -and $shutdown.closed -and $shutdown.debug_listener_closed) {
        Write-Host "SUCCESS: $validCount/$($script:ExpectedPhases) valid phases." -ForegroundColor Green
        Write-DiagnosticCue -Complete
    } else {
        Write-Host "INCOMPLETE: $validCount/$($script:ExpectedPhases) valid phases. The ZIP contains failure diagnostics, not a successful benchmark." -ForegroundColor Red
        Write-DiagnosticCue -Failed
    }
}
