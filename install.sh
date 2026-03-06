#!/usr/bin/env bash
set -euo pipefail

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

info()  { echo -e "${GREEN}[INFO]${NC} $1"; }
warn()  { echo -e "${YELLOW}[WARN]${NC} $1"; }
error() { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }

command_exists() { command -v "$1" &>/dev/null; }

echo ""
echo "========================================="
echo "  HAProxy-WI Installer"
echo "========================================="
echo ""

# Check prerequisites
info "Checking prerequisites..."

if ! command_exists docker; then
    error "Docker is not installed. Install it from https://docs.docker.com/get-docker/"
fi

if ! docker compose version &>/dev/null && ! command_exists docker-compose; then
    error "Docker Compose is not available. Install Docker Compose v2."
fi

COMPOSE_CMD="docker compose"
if ! docker compose version &>/dev/null; then
    COMPOSE_CMD="docker-compose"
fi

info "Docker: $(docker --version)"
info "Compose: $($COMPOSE_CMD version 2>/dev/null || echo 'v1')"

# Setup .env
if [ ! -f .env ]; then
    info "Creating .env from .env.example..."
    cp .env.example .env

    # Generate random secret key
    SECRET_KEY=$(openssl rand -hex 32 2>/dev/null || head -c 64 /dev/urandom | od -An -tx1 | tr -d ' \n')
    if [[ "$OSTYPE" == "darwin"* ]]; then
        sed -i '' "s|change-this-to-a-random-secret-key-in-production|${SECRET_KEY}|" .env
    else
        sed -i "s|change-this-to-a-random-secret-key-in-production|${SECRET_KEY}|" .env
    fi
    info "Generated random SECRET_KEY"

    # Prompt for configuration
    read -rp "Enter domain or IP for WebAuthn RP_ID [localhost]: " rp_id
    rp_id=${rp_id:-localhost}

    read -rp "Enter frontend origin URL [http://localhost:3000]: " rp_origin
    rp_origin=${rp_origin:-http://localhost:3000}

    read -rp "Enter PostgreSQL password [changeme_in_production]: " pg_pass
    pg_pass=${pg_pass:-changeme_in_production}

    if [[ "$OSTYPE" == "darwin"* ]]; then
        sed -i '' "s|RP_ID=localhost|RP_ID=${rp_id}|" .env
        sed -i '' "s|RP_ORIGIN=http://localhost:3000|RP_ORIGIN=${rp_origin}|" .env
        sed -i '' "s|changeme_in_production|${pg_pass}|g" .env
    else
        sed -i "s|RP_ID=localhost|RP_ID=${rp_id}|" .env
        sed -i "s|RP_ORIGIN=http://localhost:3000|RP_ORIGIN=${rp_origin}|" .env
        sed -i "s|changeme_in_production|${pg_pass}|g" .env
    fi

    info ".env configured successfully"
else
    warn ".env already exists, skipping configuration"
fi

# Build and start
info "Building and starting services..."
$COMPOSE_CMD up --build -d

# Wait for services
info "Waiting for services to be healthy..."
sleep 5

MAX_WAIT=60
WAITED=0
while ! $COMPOSE_CMD exec -T postgres pg_isready -U haproxy_admin &>/dev/null; do
    if [ $WAITED -ge $MAX_WAIT ]; then
        error "PostgreSQL failed to start within ${MAX_WAIT}s"
    fi
    sleep 2
    WAITED=$((WAITED + 2))
done
info "PostgreSQL is ready"

while ! $COMPOSE_CMD exec -T redis redis-cli ping &>/dev/null; do
    if [ $WAITED -ge $MAX_WAIT ]; then
        error "Redis failed to start within ${MAX_WAIT}s"
    fi
    sleep 2
    WAITED=$((WAITED + 2))
done
info "Redis is ready"

# Verify backend
sleep 3
if curl -sf http://localhost:8000/api/health &>/dev/null; then
    info "Backend API is running"
else
    warn "Backend may still be starting up"
fi

echo ""
echo "========================================="
echo "  HAProxy-WI is running!"
echo "========================================="
echo ""
echo "  Frontend:       http://localhost:3000"
echo "  Backend API:    http://localhost:8000/docs"
echo "  HAProxy Stats:  http://localhost:8404/stats"
echo ""
echo "  Register your first account at:"
echo "  http://localhost:3000/register"
echo ""
echo "  Manage:"
echo "    $COMPOSE_CMD logs -f     # View logs"
echo "    $COMPOSE_CMD stop        # Stop services"
echo "    $COMPOSE_CMD down        # Stop and remove"
echo "    $COMPOSE_CMD down -v     # Stop, remove, and delete data"
echo ""
