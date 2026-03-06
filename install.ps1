$ErrorActionPreference = "Stop"

function Write-Info  { Write-Host "[INFO] $args" -ForegroundColor Green }
function Write-Warn  { Write-Host "[WARN] $args" -ForegroundColor Yellow }
function Write-Err   { Write-Host "[ERROR] $args" -ForegroundColor Red; exit 1 }

Write-Host ""
Write-Host "========================================="
Write-Host "  HAProxy-WI Installer"
Write-Host "========================================="
Write-Host ""

# Check Docker
Write-Info "Checking prerequisites..."
try {
    $dockerVer = docker --version 2>&1
    Write-Info "Docker: $dockerVer"
} catch {
    Write-Err "Docker is not installed. Install Docker Desktop from https://docs.docker.com/desktop/install/windows-install/"
}

try {
    $composeVer = docker compose version 2>&1
    Write-Info "Compose: $composeVer"
} catch {
    Write-Err "Docker Compose is not available."
}

# Setup .env
if (-not (Test-Path .env)) {
    Write-Info "Creating .env from .env.example..."
    Copy-Item .env.example .env

    # Generate random secret
    $bytes = New-Object byte[] 32
    [System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
    $secretKey = -join ($bytes | ForEach-Object { $_.ToString("x2") })
    (Get-Content .env) -replace 'change-this-to-a-random-secret-key-in-production', $secretKey | Set-Content .env

    # Prompt configuration
    $rpId = Read-Host "Enter domain or IP for WebAuthn RP_ID [localhost]"
    if ([string]::IsNullOrEmpty($rpId)) { $rpId = "localhost" }

    $rpOrigin = Read-Host "Enter frontend origin URL [http://localhost:3000]"
    if ([string]::IsNullOrEmpty($rpOrigin)) { $rpOrigin = "http://localhost:3000" }

    $pgPass = Read-Host "Enter PostgreSQL password [changeme_in_production]"
    if ([string]::IsNullOrEmpty($pgPass)) { $pgPass = "changeme_in_production" }

    $content = Get-Content .env -Raw
    $content = $content -replace 'RP_ID=localhost', "RP_ID=$rpId"
    $content = $content -replace 'RP_ORIGIN=http://localhost:3000', "RP_ORIGIN=$rpOrigin"
    $content = $content -replace 'changeme_in_production', $pgPass
    Set-Content .env $content

    Write-Info ".env configured successfully"
} else {
    Write-Warn ".env already exists, skipping configuration"
}

# Build and start
Write-Info "Building and starting services..."
docker compose up --build -d
if ($LASTEXITCODE -ne 0) { Write-Err "Failed to start services" }

# Wait for services
Write-Info "Waiting for services to be healthy..."
Start-Sleep -Seconds 5

$maxWait = 60
$waited = 0
do {
    $result = docker compose exec -T postgres pg_isready -U haproxy_admin 2>&1
    if ($LASTEXITCODE -eq 0) { break }
    Start-Sleep -Seconds 2
    $waited += 2
    if ($waited -ge $maxWait) { Write-Err "PostgreSQL failed to start within ${maxWait}s" }
} while ($true)
Write-Info "PostgreSQL is ready"

do {
    $result = docker compose exec -T redis redis-cli ping 2>&1
    if ($LASTEXITCODE -eq 0) { break }
    Start-Sleep -Seconds 2
    $waited += 2
    if ($waited -ge $maxWait) { Write-Err "Redis failed to start within ${maxWait}s" }
} while ($true)
Write-Info "Redis is ready"

Start-Sleep -Seconds 3
try {
    $health = Invoke-RestMethod -Uri http://localhost:8000/api/health -TimeoutSec 5
    Write-Info "Backend API is running"
} catch {
    Write-Warn "Backend may still be starting up"
}

Write-Host ""
Write-Host "========================================="
Write-Host "  HAProxy-WI is running!"
Write-Host "========================================="
Write-Host ""
Write-Host "  Frontend:       http://localhost:3000"
Write-Host "  Backend API:    http://localhost:8000/docs"
Write-Host "  HAProxy Stats:  http://localhost:8404/stats"
Write-Host ""
Write-Host "  Register your first account at:"
Write-Host "  http://localhost:3000/register"
Write-Host ""
Write-Host "  Manage:"
Write-Host "    docker compose logs -f     # View logs"
Write-Host "    docker compose stop        # Stop services"
Write-Host "    docker compose down        # Stop and remove"
Write-Host "    docker compose down -v     # Stop, remove, and delete data"
Write-Host ""
