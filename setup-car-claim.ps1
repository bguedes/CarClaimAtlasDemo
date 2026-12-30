# Install and start the whole demo on Windows.
# Usage: powershell -ExecutionPolicy Bypass -File .\setup-car-claim.ps1
# It can be run again at any time: existing data is kept.

Set-Location $PSScriptRoot

$Models = @("gemma4:12b", "bge-m3")
$OllamaUrl = "http://localhost:11434"
$MongoUri = "mongodb://user:pass@localhost:27017/CarClaims?directConnection=true&authSource=admin"

function Write-Info { param([string]$Message) Write-Host "[INFO] $Message" -ForegroundColor Green }
function Stop-Setup { param([string]$Message) Write-Host "[ERROR] $Message" -ForegroundColor Red; exit 1 }

# PowerShell does not stop when a program fails: check it after each one
function Assert-Success { param([string]$Message) if ($LASTEXITCODE -ne 0) { Stop-Setup $Message } }

function Get-OllamaVersion {
    try { return (Invoke-RestMethod "$OllamaUrl/api/version" -TimeoutSec 5).version } catch { return $null }
}

function Test-WebApp {
    try { $null = Invoke-WebRequest "http://localhost:8080" -UseBasicParsing -TimeoutSec 5; return $true } catch { return $false }
}

Write-Info "1/5 Checking Docker and Ollama"
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Stop-Setup "Docker is not installed: https://www.docker.com/products/docker-desktop/" }
docker info *> $null
Assert-Success "Docker is not running. Start Docker Desktop, then run this script again."
docker compose version *> $null
Assert-Success "Docker Compose is missing. Update Docker Desktop."
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) { Stop-Setup "Ollama is not installed: https://ollama.com/download" }

$version = Get-OllamaVersion
if (-not $version) {
    Write-Info "Starting Ollama"
    Start-Process ollama -ArgumentList "serve" -WindowStyle Hidden
    for ($i = 0; $i -lt 30 -and -not $version; $i++) { Start-Sleep 2; $version = Get-OllamaVersion }
    if (-not $version) { Stop-Setup "Ollama does not start. Start it by hand, then run this script again." }
}
if ($version -match '^0\.1?[0-9]\.') { Stop-Setup "Ollama $version is too old for gemma4. Update it: https://ollama.com/download" }
Write-Info "Ollama $version"

Write-Info "2/5 AI models"
foreach ($model in $Models) {
    ollama show $model *> $null
    if ($LASTEXITCODE -eq 0) {
        Write-Info "$model is already there"
    } else {
        ollama pull $model
        Assert-Success "Could not download $model. Check your connection and update Ollama."
    }
}

Write-Info "3/5 MongoDB and the example claims"
docker compose up -d --wait mongodb
Assert-Success "MongoDB does not start. See: docker compose logs mongodb"
$claims = docker compose exec -T mongodb mongosh $MongoUri --quiet --eval "db.vehicle_damage.countDocuments()"
Assert-Success "Could not read the database."
if ("$claims".Trim() -eq "0") {
    docker compose cp init/dataset/CarClaims.vehicle_damage.json mongodb:/tmp/claims.json
    Assert-Success "Could not copy the example claims."
    docker compose exec -T mongodb mongoimport --uri $MongoUri --collection vehicle_damage --jsonArray --file /tmp/claims.json
    Assert-Success "Could not import the example claims."
} else {
    Write-Info "$claims claims are already there, nothing to import"
}

Write-Info "4/5 Building and starting the demo"
docker compose up -d --build
Assert-Success "The demo does not start. See the messages above."

Write-Info "5/5 Search indexes"
docker compose exec -T car-claim-server node createIndexes.js
Assert-Success "Could not create the search indexes. See the messages above."

$ready = Test-WebApp
for ($i = 0; $i -lt 30 -and -not $ready; $i++) { Start-Sleep 2; $ready = Test-WebApp }
if (-not $ready) { Stop-Setup "The web app does not answer. See: docker compose logs" }
Write-Info "The demo is ready: http://localhost:8080"
Write-Info "To stop it: docker compose down"
