# Builds and runs the preview container, runs one command against it, and always removes it.
# Usage: .\scripts\preview.ps1 [command...]     The default command only requests the page.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$name = "pr-preview-$PID"
$url = 'http://127.0.0.1:4173/'
$code = 1

Push-Location $root
try {
    docker build --quiet --tag $name preview | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'The preview image did not build.' }

    # No volume, socket or variable from the host is passed in. The inner timeout stops the container even if this script dies.
    docker run --detach --rm --name $name `
        --publish 127.0.0.1:4173:4173 `
        --user 1000:1000 --read-only --cap-drop ALL --security-opt no-new-privileges `
        --cpus 1 --memory 256m --memory-swap 256m --pids-limit 64 `
        $name timeout 600 node server.mjs | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'The preview container did not start.' }

    curl.exe --fail --silent --retry 30 --retry-delay 1 --retry-all-errors --max-time 60 --output NUL $url
    if ($LASTEXITCODE -ne 0) { throw 'The preview did not answer.' }

    if ($args.Count -gt 0) {
        & $args[0] @($args | Select-Object -Skip 1)
        $code = $LASTEXITCODE
    } else { $code = 0 }
    Write-Output "Preview command finished with exit code $code."
} finally {
    # These fail harmlessly when the build or the container never started.
    $ErrorActionPreference = 'Continue'
    docker rm --force $name 2>$null | Out-Null
    docker image rm --force $name 2>$null | Out-Null
    Pop-Location
}
exit $code
