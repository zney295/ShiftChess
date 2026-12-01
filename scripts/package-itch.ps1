$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    npm.cmd run build:itch
    if ($LASTEXITCODE -ne 0) { throw 'The HTML5 build failed.' }

    $htmlBuild = 'output/game-off/html5'
    $licenses = Join-Path $htmlBuild 'licenses'
    New-Item -ItemType Directory -Path $licenses -Force | Out-Null
    Copy-Item -LiteralPath 'node_modules/three/LICENSE' -Destination (Join-Path $licenses 'three.txt')
    Copy-Item -LiteralPath 'node_modules/chess.js/LICENSE' -Destination (Join-Path $licenses 'chess.js.txt')

    $archive = 'output/game-off/ShiftChess-Game-Off-2026.zip'
    $entries = (Get-ChildItem -LiteralPath $htmlBuild).FullName
    Compress-Archive -LiteralPath $entries -DestinationPath $archive -CompressionLevel Optimal -Force
    (Get-Item -LiteralPath $archive).FullName
} finally {
    Pop-Location
}
