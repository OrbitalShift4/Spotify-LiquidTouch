# Requires Windows, Spicetify, and an existing LiquidTouch theme and extension.
[CmdletBinding()]
param([string]$LoaderPath)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$expectedHash = '0ad137c02f45badc717bf6f29b14309063fb9ee470a470fb840d0f5bb9aa093d'
$loaderUrl = 'https://raw.githubusercontent.com/OrbitalShift4/Spotify-LiquidTouch/beta/beta/LiquidTouch-Preview-Loader-v1.9.13.js'
$spice = (Get-Command spicetify -ErrorAction Stop).Source
$lines = @(& $spice -c)
if ($LASTEXITCODE -ne 0 -or $lines.Count -eq 0) { throw 'Could not locate the Spicetify configuration.' }
$config = $lines[-1].Trim()
if (-not (Test-Path -LiteralPath $config -PathType Leaf)) { throw "Spicetify configuration was not found: $config" }
$directory = Join-Path (Split-Path -Parent $config) 'Extensions'
$target = Join-Path $directory 'liquid-touch.js'
if (-not (Test-Path -LiteralPath $target -PathType Leaf)) {
    throw 'This transition requires an existing LiquidTouch installation.'
}

$staged = Join-Path $directory ('.liquid-touch-' + [Guid]::NewGuid().ToString('N') + '.tmp')
$stamp = [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssffffZ')
$backup = Join-Path $directory "liquid-touch.js.previous-$stamp.bak"
$replaced = $false
try {
    if ($LoaderPath) {
        Copy-Item -LiteralPath $LoaderPath -Destination $staged
    } else {
        Invoke-WebRequest -UseBasicParsing -Uri $loaderUrl -OutFile $staged
    }
    if ((Get-FileHash -LiteralPath $staged -Algorithm SHA256).Hash -ne $expectedHash) {
        throw 'The Preview loader checksum did not match. The existing extension was kept.'
    }
    [IO.File]::Replace($staged, $target, $backup)
    $replaced = $true
    & $spice apply
    if ($LASTEXITCODE -ne 0) { throw "Spicetify apply failed (exit $LASTEXITCODE)." }
    Write-Host 'Open Spotify and check LiquidTouch Settings > Updates for v1.9.13.'
    Write-Host "Previous extension backed up to $backup"
} catch {
    $failure = $_.Exception.Message
    if ($replaced) {
        $rollback = Join-Path $directory ('.liquid-touch-' + [Guid]::NewGuid().ToString('N') + '.tmp')
        try {
            Copy-Item -LiteralPath $backup -Destination $rollback
            [IO.File]::Replace($rollback, $target, $null)
            & $spice apply
            if ($LASTEXITCODE -ne 0) { throw "Reapplying the previous extension failed (exit $LASTEXITCODE)." }
        } catch {
            throw "$failure Rollback needs attention. The original extension is at $backup. $($_.Exception.Message)"
        } finally {
            if (Test-Path -LiteralPath $rollback) { Remove-Item -LiteralPath $rollback -Force }
        }
        throw "$failure The previous extension was restored. Backup: $backup"
    }
    throw
} finally {
    if (Test-Path -LiteralPath $staged) { Remove-Item -LiteralPath $staged -Force }
}
