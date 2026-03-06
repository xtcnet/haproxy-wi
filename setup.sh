#!/usr/bin/env bash
#
# HAProxy-WI Setup Script
# Supports: Ubuntu 14.04, 16.04, 18.04, 20.04+
# Features: install, uninstall, repair, status
#
set -euo pipefail

REPO_URL="https://github.com/xtcnet/haproxy-wi.git"
INSTALL_DIR="/opt/haproxy-wi"
COMPOSE_STANDALONE_URL="https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)"
MIN_DOCKER_VERSION="20.10"
MIN_COMPOSE_VERSION="2.0"
LOG_FILE="/var/log/haproxy-wi-setup.log"

# ─── Colors ───────────────────────────────────────────────────────────────────

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

# ─── Helpers ──────────────────────────────────────────────────────────────────

log()   { echo -e "${GREEN}[INFO]${NC}  $1" | tee -a "$LOG_FILE"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $1" | tee -a "$LOG_FILE"; }
err()   { echo -e "${RED}[ERROR]${NC} $1" | tee -a "$LOG_FILE"; }
fatal() { err "$1"; exit 1; }
step()  { echo -e "${CYAN}[STEP]${NC}  ${BOLD}$1${NC}" | tee -a "$LOG_FILE"; }

confirm() {
    local prompt="${1:-Continue?}"
    local default="${2:-y}"
    local yn
    if [[ "$default" == "y" ]]; then
        read -rp "$(echo -e "${YELLOW}$prompt [Y/n]: ${NC}")" yn
        yn=${yn:-y}
    else
        read -rp "$(echo -e "${YELLOW}$prompt [y/N]: ${NC}")" yn
        yn=${yn:-n}
    fi
    [[ "$yn" =~ ^[Yy]$ ]]
}

check_root() {
    if [[ $EUID -ne 0 ]]; then
        fatal "This script must be run as root. Use: sudo $0 $*"
    fi
}

get_os_info() {
    if [[ -f /etc/os-release ]]; then
        . /etc/os-release
        OS_ID="${ID:-unknown}"
        OS_VERSION="${VERSION_ID:-unknown}"
        OS_CODENAME="${VERSION_CODENAME:-${UBUNTU_CODENAME:-unknown}}"
        OS_PRETTY="${PRETTY_NAME:-$OS_ID $OS_VERSION}"
    elif [[ -f /etc/lsb-release ]]; then
        . /etc/lsb-release
        OS_ID="ubuntu"
        OS_VERSION="${DISTRIB_RELEASE:-unknown}"
        OS_CODENAME="${DISTRIB_CODENAME:-unknown}"
        OS_PRETTY="${DISTRIB_DESCRIPTION:-Ubuntu $OS_VERSION}"
    else
        OS_ID="unknown"
        OS_VERSION="unknown"
        OS_CODENAME="unknown"
        OS_PRETTY="Unknown Linux"
    fi
}

version_gte() {
    printf '%s\n%s' "$2" "$1" | sort -V -C
}

command_exists() {
    command -v "$1" &>/dev/null
}

get_compose_cmd() {
    if docker compose version &>/dev/null 2>&1; then
        echo "docker compose"
    elif command_exists docker-compose; then
        echo "docker-compose"
    else
        echo ""
    fi
}

# ─── Component Checks ────────────────────────────────────────────────────────

check_system_requirements() {
    step "Checking system requirements"

    local mem_kb
    mem_kb=$(grep MemTotal /proc/meminfo | awk '{print $2}')
    local mem_mb=$((mem_kb / 1024))
    if [[ $mem_mb -lt 1024 ]]; then
        warn "System has ${mem_mb}MB RAM. Minimum recommended: 1024MB"
    else
        log "RAM: ${mem_mb}MB (OK)"
    fi

    local disk_avail
    disk_avail=$(df -BM --output=avail / | tail -1 | tr -d ' M')
    if [[ $disk_avail -lt 2048 ]]; then
        warn "Root has ${disk_avail}MB free. Minimum recommended: 2048MB"
    else
        log "Disk: ${disk_avail}MB available (OK)"
    fi

    local cpu_count
    cpu_count=$(nproc 2>/dev/null || echo 1)
    log "CPU cores: $cpu_count"
}

check_curl() {
    if command_exists curl; then
        log "curl: $(curl --version | head -1) (OK)"
        return 0
    fi
    return 1
}

check_git() {
    if command_exists git; then
        log "git: $(git --version) (OK)"
        return 0
    fi
    return 1
}

check_openssl() {
    if command_exists openssl; then
        log "openssl: $(openssl version) (OK)"
        return 0
    fi
    return 1
}

check_docker() {
    if ! command_exists docker; then
        return 1
    fi
    local ver
    ver=$(docker version --format '{{.Server.Version}}' 2>/dev/null || docker version --format '{{.Client.Version}}' 2>/dev/null || echo "0.0")
    ver=$(echo "$ver" | grep -oP '^\d+\.\d+' || echo "0.0")
    if version_gte "$ver" "$MIN_DOCKER_VERSION"; then
        log "Docker: $ver (OK)"
        return 0
    else
        warn "Docker version $ver is below minimum $MIN_DOCKER_VERSION"
        return 1
    fi
}

check_docker_compose() {
    local compose_cmd
    compose_cmd=$(get_compose_cmd)
    if [[ -z "$compose_cmd" ]]; then
        return 1
    fi
    local ver
    ver=$($compose_cmd version --short 2>/dev/null || $compose_cmd version 2>/dev/null | grep -oP '\d+\.\d+\.\d+' | head -1 || echo "0.0")
    ver=$(echo "$ver" | grep -oP '^\d+\.\d+' || echo "0.0")
    if version_gte "$ver" "$MIN_COMPOSE_VERSION"; then
        log "Docker Compose: $ver via '$compose_cmd' (OK)"
        return 0
    else
        warn "Docker Compose version $ver is below minimum $MIN_COMPOSE_VERSION"
        return 1
    fi
}

check_docker_running() {
    if docker info &>/dev/null; then
        log "Docker daemon: running (OK)"
        return 0
    fi
    return 1
}

# ─── Installers ───────────────────────────────────────────────────────────────

install_base_packages() {
    step "Installing base packages (curl, git, openssl, ca-certificates, gnupg)"
    apt-get update -qq
    apt-get install -y -qq \
        curl \
        git \
        openssl \
        ca-certificates \
        gnupg \
        lsb-release \
        apt-transport-https \
        software-properties-common \
        >/dev/null 2>&1
    log "Base packages installed"
}

install_docker() {
    step "Installing Docker Engine"

    get_os_info

    # Remove old packages
    local old_pkgs=(docker docker-engine docker.io containerd runc docker-doc docker-compose podman-docker)
    for pkg in "${old_pkgs[@]}"; do
        apt-get remove -y -qq "$pkg" 2>/dev/null || true
    done

    # Determine install method based on Ubuntu version
    local use_legacy=false
    if [[ "$OS_ID" == "ubuntu" ]]; then
        local major_ver
        major_ver=$(echo "$OS_VERSION" | cut -d. -f1)
        if [[ "$major_ver" -lt 18 ]]; then
            use_legacy=true
        fi
    fi

    if [[ "$use_legacy" == true ]]; then
        # Ubuntu 14.04 / 16.04: use get.docker.com convenience script
        warn "Detected Ubuntu $OS_VERSION. Using convenience script for Docker install."
        curl -fsSL https://get.docker.com -o /tmp/get-docker.sh
        sh /tmp/get-docker.sh
        rm -f /tmp/get-docker.sh
    else
        # Ubuntu 18.04+: use official apt repo
        install -m 0755 -d /etc/apt/keyrings

        if [[ -f /etc/apt/keyrings/docker.gpg ]]; then
            rm -f /etc/apt/keyrings/docker.gpg
        fi

        curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
        chmod a+r /etc/apt/keyrings/docker.gpg

        local arch
        arch=$(dpkg --print-architecture)
        local codename
        codename=$(. /etc/os-release && echo "${VERSION_CODENAME:-${UBUNTU_CODENAME:-$(lsb_release -cs 2>/dev/null || echo focal)}}")

        echo "deb [arch=$arch signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $codename stable" \
            > /etc/apt/sources.list.d/docker.list

        apt-get update -qq
        apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin >/dev/null 2>&1
    fi

    systemctl enable docker
    systemctl start docker

    log "Docker installed successfully"
}

install_docker_compose_standalone() {
    step "Installing Docker Compose (standalone)"

    local dest="/usr/local/bin/docker-compose"
    curl -fsSL "$COMPOSE_STANDALONE_URL" -o "$dest"
    chmod +x "$dest"

    if docker-compose version &>/dev/null; then
        log "Docker Compose standalone installed: $(docker-compose version --short 2>/dev/null)"
    else
        fatal "Docker Compose installation failed"
    fi
}

ensure_docker_running() {
    if ! check_docker_running; then
        step "Starting Docker daemon"
        systemctl enable docker 2>/dev/null || true
        systemctl start docker 2>/dev/null || true
        sleep 3
        if ! check_docker_running; then
            # Try service command for older systems
            service docker start 2>/dev/null || true
            sleep 3
            check_docker_running || fatal "Cannot start Docker daemon"
        fi
        log "Docker daemon started"
    fi
}

# ─── Application ──────────────────────────────────────────────────────────────

clone_or_update_repo() {
    step "Setting up application at $INSTALL_DIR"

    if [[ -d "$INSTALL_DIR/.git" ]]; then
        log "Repository exists, pulling latest changes..."
        cd "$INSTALL_DIR"
        git fetch origin
        git reset --hard origin/master
    elif [[ -d "$INSTALL_DIR" ]]; then
        warn "$INSTALL_DIR exists but is not a git repo. Backing up and re-cloning."
        local backup="${INSTALL_DIR}.backup.$(date +%s)"
        mv "$INSTALL_DIR" "$backup"
        log "Backup created at $backup"
        git clone "$REPO_URL" "$INSTALL_DIR"
    else
        git clone "$REPO_URL" "$INSTALL_DIR"
    fi

    cd "$INSTALL_DIR"
    log "Application source ready"
}

configure_env() {
    step "Configuring environment"

    cd "$INSTALL_DIR"

    if [[ -f .env ]]; then
        if confirm "Existing .env found. Overwrite with fresh config?" "n"; then
            cp .env ".env.backup.$(date +%s)"
            log "Existing .env backed up"
        else
            log "Keeping existing .env"
            return
        fi
    fi

    cp .env.example .env

    # Generate secret key
    local secret_key
    secret_key=$(openssl rand -hex 32)
    sed -i "s|change-this-to-a-random-secret-key-in-production|${secret_key}|" .env
    log "Generated random SECRET_KEY"

    # Generate postgres password
    local pg_pass
    pg_pass=$(openssl rand -base64 18 | tr -d '/+=')

    echo ""
    echo -e "${BLUE}═══════════════════════════════════════${NC}"
    echo -e "${BLUE}  Configuration${NC}"
    echo -e "${BLUE}═══════════════════════════════════════${NC}"
    echo ""

    local rp_id rp_origin

    read -rp "$(echo -e "${CYAN}WebAuthn domain (RP_ID) [localhost]: ${NC}")" rp_id
    rp_id=${rp_id:-localhost}

    local default_origin="http://${rp_id}:3000"
    if [[ "$rp_id" == "localhost" ]]; then
        default_origin="http://localhost:3000"
    fi
    read -rp "$(echo -e "${CYAN}Frontend origin URL [${default_origin}]: ${NC}")" rp_origin
    rp_origin=${rp_origin:-$default_origin}

    read -rp "$(echo -e "${CYAN}PostgreSQL password [auto-generated]: ${NC}")" user_pg_pass
    if [[ -n "$user_pg_pass" ]]; then
        pg_pass="$user_pg_pass"
    fi

    sed -i "s|RP_ID=localhost|RP_ID=${rp_id}|" .env
    sed -i "s|RP_ORIGIN=http://localhost:3000|RP_ORIGIN=${rp_origin}|" .env
    sed -i "s|changeme_in_production|${pg_pass}|g" .env

    # Secure the .env file
    chmod 600 .env

    echo ""
    log "Environment configured"
    log "PostgreSQL password: $pg_pass (save this!)"
}

build_and_start() {
    step "Building and starting services"

    cd "$INSTALL_DIR"

    local compose_cmd
    compose_cmd=$(get_compose_cmd)
    if [[ -z "$compose_cmd" ]]; then
        fatal "Docker Compose not available"
    fi

    $compose_cmd build --no-cache 2>&1 | tee -a "$LOG_FILE"
    $compose_cmd up -d 2>&1 | tee -a "$LOG_FILE"

    log "Containers started"
}

wait_for_services() {
    step "Waiting for services to be healthy"

    cd "$INSTALL_DIR"

    local compose_cmd
    compose_cmd=$(get_compose_cmd)
    local max_wait=90
    local waited=0

    # Wait for PostgreSQL
    echo -n "  Waiting for PostgreSQL..."
    while ! $compose_cmd exec -T postgres pg_isready -U haproxy_admin &>/dev/null 2>&1; do
        if [[ $waited -ge $max_wait ]]; then
            echo ""
            err "PostgreSQL failed to start within ${max_wait}s"
            echo "  Check logs: $compose_cmd logs postgres"
            return 1
        fi
        echo -n "."
        sleep 2
        waited=$((waited + 2))
    done
    echo -e " ${GREEN}ready${NC}"

    # Wait for Redis
    echo -n "  Waiting for Redis..."
    waited=0
    while ! $compose_cmd exec -T redis redis-cli ping &>/dev/null 2>&1; do
        if [[ $waited -ge $max_wait ]]; then
            echo ""
            err "Redis failed to start within ${max_wait}s"
            echo "  Check logs: $compose_cmd logs redis"
            return 1
        fi
        echo -n "."
        sleep 2
        waited=$((waited + 2))
    done
    echo -e " ${GREEN}ready${NC}"

    # Wait for backend
    echo -n "  Waiting for Backend API..."
    waited=0
    while ! curl -sf http://localhost:8000/api/health &>/dev/null 2>&1; do
        if [[ $waited -ge $max_wait ]]; then
            echo ""
            warn "Backend did not respond within ${max_wait}s (may still be starting)"
            echo "  Check logs: $compose_cmd logs backend"
            return 0
        fi
        echo -n "."
        sleep 3
        waited=$((waited + 3))
    done
    echo -e " ${GREEN}ready${NC}"

    # Check frontend
    echo -n "  Waiting for Frontend..."
    waited=0
    while ! curl -sf http://localhost:3000 &>/dev/null 2>&1; do
        if [[ $waited -ge 30 ]]; then
            echo ""
            warn "Frontend did not respond within 30s (may still be starting)"
            return 0
        fi
        echo -n "."
        sleep 2
        waited=$((waited + 2))
    done
    echo -e " ${GREEN}ready${NC}"

    log "All services healthy"
}

create_systemd_service() {
    step "Creating systemd service"

    local compose_cmd
    compose_cmd=$(get_compose_cmd)

    cat > /etc/systemd/system/haproxy-wi.service <<UNIT
[Unit]
Description=HAProxy-WI Management Interface
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=$INSTALL_DIR
ExecStart=$compose_cmd up -d
ExecStop=$compose_cmd down
ExecReload=$compose_cmd restart
TimeoutStartSec=300

[Install]
WantedBy=multi-user.target
UNIT

    systemctl daemon-reload
    systemctl enable haproxy-wi.service 2>/dev/null || true
    log "Systemd service created and enabled (auto-starts on boot)"
}

print_success() {
    local rp_origin
    rp_origin=$(grep RP_ORIGIN "$INSTALL_DIR/.env" 2>/dev/null | cut -d= -f2 || echo "http://localhost:3000")

    echo ""
    echo -e "${GREEN}═══════════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}  HAProxy-WI installed successfully!${NC}"
    echo -e "${GREEN}═══════════════════════════════════════════════════════${NC}"
    echo ""
    echo -e "  ${BOLD}Frontend:${NC}       http://localhost:3000"
    echo -e "  ${BOLD}Backend API:${NC}    http://localhost:8000/docs"
    echo -e "  ${BOLD}HAProxy Stats:${NC}  http://localhost:8404/stats"
    echo ""
    echo -e "  ${BOLD}First steps:${NC}"
    echo -e "    1. Open ${CYAN}${rp_origin}/register${NC}"
    echo -e "    2. Create your admin account with a passkey"
    echo -e "    3. Start managing your HAProxy configuration"
    echo ""
    echo -e "  ${BOLD}Management:${NC}"
    echo -e "    sudo systemctl status haproxy-wi    # Check status"
    echo -e "    sudo systemctl restart haproxy-wi   # Restart"
    echo -e "    sudo $0 status                      # Full status"
    echo -e "    sudo $0 repair                      # Repair"
    echo -e "    sudo $0 uninstall                   # Uninstall"
    echo ""
    echo -e "  ${BOLD}Logs:${NC}"
    echo -e "    Setup log:     $LOG_FILE"
    echo -e "    Service logs:  cd $INSTALL_DIR && $(get_compose_cmd) logs -f"
    echo ""
}

# ─── Install ──────────────────────────────────────────────────────────────────

do_install() {
    echo ""
    echo -e "${BLUE}═══════════════════════════════════════${NC}"
    echo -e "${BLUE}  HAProxy-WI Installer${NC}"
    echo -e "${BLUE}═══════════════════════════════════════${NC}"
    echo ""

    check_root

    mkdir -p "$(dirname "$LOG_FILE")"
    echo "--- Install started: $(date) ---" >> "$LOG_FILE"

    get_os_info
    log "OS: $OS_PRETTY ($OS_ID $OS_VERSION)"

    check_system_requirements

    # ── Check and install base packages ──
    local need_base=false
    check_curl  || need_base=true
    check_git   || need_base=true
    check_openssl || need_base=true

    if [[ "$need_base" == true ]]; then
        install_base_packages
    fi

    # ── Check and install Docker ──
    if ! check_docker; then
        log "Docker not found or outdated. Installing..."
        install_docker
        check_docker || fatal "Docker installation failed"
    fi

    ensure_docker_running

    # ── Check and install Docker Compose ──
    if ! check_docker_compose; then
        log "Docker Compose not found or outdated. Installing standalone..."
        install_docker_compose_standalone
        check_docker_compose || fatal "Docker Compose installation failed"
    fi

    echo ""
    log "All prerequisites satisfied"
    echo ""

    # ── Deploy application ──
    clone_or_update_repo
    configure_env
    build_and_start

    if wait_for_services; then
        create_systemd_service
        print_success
    else
        warn "Some services may not be fully ready. Check logs."
        create_systemd_service
        print_success
    fi

    echo "--- Install completed: $(date) ---" >> "$LOG_FILE"
}

# ─── Uninstall ────────────────────────────────────────────────────────────────

do_uninstall() {
    echo ""
    echo -e "${RED}═══════════════════════════════════════${NC}"
    echo -e "${RED}  HAProxy-WI Uninstaller${NC}"
    echo -e "${RED}═══════════════════════════════════════${NC}"
    echo ""

    check_root

    echo "This will remove HAProxy-WI from this system."
    echo ""
    echo "  Options:"
    echo "    1) Remove containers only (keep data and config)"
    echo "    2) Remove containers and volumes (delete all data)"
    echo "    3) Full removal (containers, data, source, systemd service)"
    echo "    4) Cancel"
    echo ""

    local choice
    read -rp "$(echo -e "${YELLOW}Select option [1-4]: ${NC}")" choice

    case "$choice" in
        1)
            step "Removing containers (keeping data)"
            if [[ -d "$INSTALL_DIR" ]]; then
                cd "$INSTALL_DIR"
                local compose_cmd
                compose_cmd=$(get_compose_cmd)
                if [[ -n "$compose_cmd" ]]; then
                    $compose_cmd down 2>/dev/null || true
                fi
            fi
            log "Containers removed. Data volumes preserved."
            log "To restart: cd $INSTALL_DIR && $(get_compose_cmd) up -d"
            ;;
        2)
            step "Removing containers and volumes"
            if [[ -d "$INSTALL_DIR" ]]; then
                cd "$INSTALL_DIR"
                local compose_cmd
                compose_cmd=$(get_compose_cmd)
                if [[ -n "$compose_cmd" ]]; then
                    $compose_cmd down -v --remove-orphans 2>/dev/null || true
                fi
            fi
            log "Containers and volumes removed."
            ;;
        3)
            if ! confirm "This will DELETE ALL DATA and configuration. Are you sure?" "n"; then
                log "Uninstall cancelled"
                exit 0
            fi

            step "Full removal"

            # Stop and remove containers + volumes
            if [[ -d "$INSTALL_DIR" ]]; then
                cd /tmp
                local compose_cmd
                compose_cmd=$(get_compose_cmd)
                if [[ -n "$compose_cmd" ]]; then
                    (cd "$INSTALL_DIR" && $compose_cmd down -v --rmi all --remove-orphans 2>/dev/null) || true
                fi
            fi

            # Remove systemd service
            if [[ -f /etc/systemd/system/haproxy-wi.service ]]; then
                systemctl stop haproxy-wi 2>/dev/null || true
                systemctl disable haproxy-wi 2>/dev/null || true
                rm -f /etc/systemd/system/haproxy-wi.service
                systemctl daemon-reload
                log "Systemd service removed"
            fi

            # Remove install directory
            if [[ -d "$INSTALL_DIR" ]]; then
                rm -rf "$INSTALL_DIR"
                log "Removed $INSTALL_DIR"
            fi

            # Clean up dangling images
            docker image prune -f &>/dev/null || true

            echo ""
            log "HAProxy-WI fully uninstalled"

            if confirm "Also remove Docker?" "n"; then
                step "Removing Docker"
                systemctl stop docker 2>/dev/null || true
                apt-get purge -y -qq docker-ce docker-ce-cli containerd.io \
                    docker-buildx-plugin docker-compose-plugin 2>/dev/null || true
                apt-get autoremove -y -qq 2>/dev/null || true
                rm -rf /var/lib/docker /var/lib/containerd
                rm -f /etc/apt/sources.list.d/docker.list
                rm -f /etc/apt/keyrings/docker.gpg
                rm -f /usr/local/bin/docker-compose
                log "Docker removed"
            fi
            ;;
        4|*)
            log "Uninstall cancelled"
            exit 0
            ;;
    esac

    echo ""
}

# ─── Repair ───────────────────────────────────────────────────────────────────

do_repair() {
    echo ""
    echo -e "${YELLOW}═══════════════════════════════════════${NC}"
    echo -e "${YELLOW}  HAProxy-WI Repair${NC}"
    echo -e "${YELLOW}═══════════════════════════════════════${NC}"
    echo ""

    check_root

    echo "  Repair options:"
    echo "    1) Restart all services"
    echo "    2) Rebuild containers (keep data)"
    echo "    3) Rebuild containers (reset database)"
    echo "    4) Fix Docker / Docker Compose"
    echo "    5) Re-pull source and rebuild"
    echo "    6) Regenerate .env (new secrets, keep settings)"
    echo "    7) Full repair (fix everything)"
    echo "    8) Cancel"
    echo ""

    local choice
    read -rp "$(echo -e "${YELLOW}Select option [1-8]: ${NC}")" choice

    local compose_cmd
    compose_cmd=$(get_compose_cmd)

    case "$choice" in
        1)
            step "Restarting all services"
            cd "$INSTALL_DIR" || fatal "$INSTALL_DIR not found. Run install first."
            $compose_cmd restart
            wait_for_services
            log "Services restarted"
            ;;
        2)
            step "Rebuilding containers (keeping data)"
            cd "$INSTALL_DIR" || fatal "$INSTALL_DIR not found"
            $compose_cmd down
            $compose_cmd build --no-cache
            $compose_cmd up -d
            wait_for_services
            log "Containers rebuilt"
            ;;
        3)
            if ! confirm "This will DELETE the database. Continue?" "n"; then
                exit 0
            fi
            step "Rebuilding with database reset"
            cd "$INSTALL_DIR" || fatal "$INSTALL_DIR not found"
            $compose_cmd down -v
            $compose_cmd build --no-cache
            $compose_cmd up -d
            wait_for_services
            log "Containers rebuilt with fresh database"
            ;;
        4)
            step "Fixing Docker installation"
            get_os_info

            if ! check_docker; then
                install_docker
            fi
            ensure_docker_running

            if ! check_docker_compose; then
                install_docker_compose_standalone
            fi

            log "Docker components fixed"
            ;;
        5)
            step "Re-pulling source and rebuilding"
            if [[ -d "$INSTALL_DIR/.git" ]]; then
                cd "$INSTALL_DIR"
                # Preserve .env
                local env_backup=""
                if [[ -f .env ]]; then
                    env_backup=$(cat .env)
                fi

                git fetch origin
                git reset --hard origin/master

                # Restore .env
                if [[ -n "$env_backup" ]]; then
                    echo "$env_backup" > .env
                    chmod 600 .env
                fi

                compose_cmd=$(get_compose_cmd)
                $compose_cmd down
                $compose_cmd build --no-cache
                $compose_cmd up -d
                wait_for_services
                log "Source updated and rebuilt"
            else
                fatal "$INSTALL_DIR is not a git repository. Run full install."
            fi
            ;;
        6)
            step "Regenerating secrets in .env"
            cd "$INSTALL_DIR" || fatal "$INSTALL_DIR not found"
            if [[ ! -f .env ]]; then
                fatal ".env not found"
            fi

            local new_secret
            new_secret=$(openssl rand -hex 32)
            sed -i "s|^SECRET_KEY=.*|SECRET_KEY=${new_secret}|" .env
            chmod 600 .env
            log "SECRET_KEY regenerated"

            if confirm "Restart services to apply?" "y"; then
                compose_cmd=$(get_compose_cmd)
                $compose_cmd restart backend
                log "Backend restarted with new secret"
                warn "All existing user sessions are now invalid"
            fi
            ;;
        7)
            step "Full repair"
            get_os_info

            # Fix Docker
            if ! check_docker; then
                install_docker
            fi
            ensure_docker_running
            if ! check_docker_compose; then
                install_docker_compose_standalone
            fi

            # Fix source
            clone_or_update_repo

            # Fix .env
            cd "$INSTALL_DIR"
            if [[ ! -f .env ]]; then
                configure_env
            fi

            # Rebuild
            compose_cmd=$(get_compose_cmd)
            $compose_cmd down 2>/dev/null || true
            $compose_cmd build --no-cache
            $compose_cmd up -d
            wait_for_services
            create_systemd_service
            log "Full repair completed"
            ;;
        8|*)
            log "Repair cancelled"
            exit 0
            ;;
    esac

    echo ""
}

# ─── Status ───────────────────────────────────────────────────────────────────

do_status() {
    echo ""
    echo -e "${BLUE}═══════════════════════════════════════${NC}"
    echo -e "${BLUE}  HAProxy-WI Status${NC}"
    echo -e "${BLUE}═══════════════════════════════════════${NC}"
    echo ""

    get_os_info
    echo -e "  ${BOLD}System:${NC}    $OS_PRETTY"
    echo ""

    # Prerequisites
    echo -e "  ${BOLD}Prerequisites:${NC}"
    local all_ok=true

    if check_curl &>/dev/null; then
        echo -e "    curl:             ${GREEN}installed${NC}"
    else
        echo -e "    curl:             ${RED}missing${NC}"
        all_ok=false
    fi

    if check_git &>/dev/null; then
        echo -e "    git:              ${GREEN}installed${NC}"
    else
        echo -e "    git:              ${RED}missing${NC}"
        all_ok=false
    fi

    if check_openssl &>/dev/null; then
        echo -e "    openssl:          ${GREEN}installed${NC}"
    else
        echo -e "    openssl:          ${RED}missing${NC}"
        all_ok=false
    fi

    if check_docker 2>/dev/null; then
        echo -e "    Docker:           ${GREEN}$(docker --version 2>/dev/null | head -c 50)${NC}"
    else
        echo -e "    Docker:           ${RED}missing or outdated${NC}"
        all_ok=false
    fi

    if check_docker_compose 2>/dev/null; then
        local cc
        cc=$(get_compose_cmd)
        echo -e "    Docker Compose:   ${GREEN}$($cc version --short 2>/dev/null || echo 'installed')${NC}"
    else
        echo -e "    Docker Compose:   ${RED}missing or outdated${NC}"
        all_ok=false
    fi

    if docker info &>/dev/null 2>&1; then
        echo -e "    Docker daemon:    ${GREEN}running${NC}"
    else
        echo -e "    Docker daemon:    ${RED}not running${NC}"
        all_ok=false
    fi

    echo ""

    # Application
    echo -e "  ${BOLD}Application:${NC}"

    if [[ -d "$INSTALL_DIR" ]]; then
        echo -e "    Install dir:      ${GREEN}$INSTALL_DIR${NC}"
    else
        echo -e "    Install dir:      ${RED}not found${NC}"
        all_ok=false
    fi

    if [[ -f "$INSTALL_DIR/.env" ]]; then
        echo -e "    Configuration:    ${GREEN}.env present${NC}"
    else
        echo -e "    Configuration:    ${RED}.env missing${NC}"
    fi

    if systemctl is-enabled haproxy-wi &>/dev/null 2>&1; then
        echo -e "    Systemd service:  ${GREEN}enabled${NC}"
    else
        echo -e "    Systemd service:  ${YELLOW}not configured${NC}"
    fi

    echo ""

    # Containers
    if [[ -d "$INSTALL_DIR" ]] && docker info &>/dev/null 2>&1; then
        echo -e "  ${BOLD}Containers:${NC}"
        cd "$INSTALL_DIR"
        local compose_cmd
        compose_cmd=$(get_compose_cmd)
        if [[ -n "$compose_cmd" ]]; then
            $compose_cmd ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}" 2>/dev/null | while IFS= read -r line; do
                if echo "$line" | grep -qi "up\|running"; then
                    echo -e "    ${GREEN}$line${NC}"
                elif echo "$line" | grep -qi "name\|---"; then
                    echo -e "    ${BOLD}$line${NC}"
                else
                    echo -e "    ${RED}$line${NC}"
                fi
            done
        fi
    fi

    echo ""

    # Connectivity
    echo -e "  ${BOLD}Endpoints:${NC}"
    if curl -sf http://localhost:8000/api/health &>/dev/null 2>&1; then
        echo -e "    Backend API:      ${GREEN}http://localhost:8000 (healthy)${NC}"
    else
        echo -e "    Backend API:      ${RED}http://localhost:8000 (unreachable)${NC}"
    fi
    if curl -sf http://localhost:3000 &>/dev/null 2>&1; then
        echo -e "    Frontend:         ${GREEN}http://localhost:3000 (serving)${NC}"
    else
        echo -e "    Frontend:         ${RED}http://localhost:3000 (unreachable)${NC}"
    fi
    if curl -sf http://localhost:8404/stats &>/dev/null 2>&1; then
        echo -e "    HAProxy Stats:    ${GREEN}http://localhost:8404/stats (active)${NC}"
    else
        echo -e "    HAProxy Stats:    ${YELLOW}http://localhost:8404/stats (unreachable)${NC}"
    fi

    echo ""

    if [[ "$all_ok" == false ]]; then
        echo -e "  ${YELLOW}Some components need attention. Run: sudo $0 repair${NC}"
    fi

    echo ""
}

# ─── Update ───────────────────────────────────────────────────────────────────

do_update() {
    echo ""
    echo -e "${BLUE}═══════════════════════════════════════${NC}"
    echo -e "${BLUE}  HAProxy-WI Update${NC}"
    echo -e "${BLUE}═══════════════════════════════════════${NC}"
    echo ""

    check_root

    if [[ ! -d "$INSTALL_DIR/.git" ]]; then
        fatal "$INSTALL_DIR is not a git repository. Run install first."
    fi

    cd "$INSTALL_DIR"

    # Preserve .env
    local env_backup=""
    if [[ -f .env ]]; then
        env_backup=$(cat .env)
    fi

    step "Pulling latest changes"
    git fetch origin
    local local_hash remote_hash
    local_hash=$(git rev-parse HEAD)
    remote_hash=$(git rev-parse origin/master)

    if [[ "$local_hash" == "$remote_hash" ]]; then
        log "Already up to date"
        echo ""
        return
    fi

    log "Updates available: $(git log --oneline HEAD..origin/master | wc -l) new commit(s)"
    git log --oneline HEAD..origin/master

    if ! confirm "Apply updates and rebuild?" "y"; then
        log "Update cancelled"
        return
    fi

    git reset --hard origin/master

    # Restore .env
    if [[ -n "$env_backup" ]]; then
        echo "$env_backup" > .env
        chmod 600 .env
    fi

    local compose_cmd
    compose_cmd=$(get_compose_cmd)

    step "Rebuilding"
    $compose_cmd down
    $compose_cmd build --no-cache
    $compose_cmd up -d

    wait_for_services
    log "Update completed"
    echo ""
}

# ─── Usage ────────────────────────────────────────────────────────────────────

usage() {
    echo ""
    echo -e "${BOLD}HAProxy-WI Setup Script${NC}"
    echo ""
    echo "Usage: sudo $0 <command>"
    echo ""
    echo "Commands:"
    echo "  install     Check prerequisites, install missing components, deploy"
    echo "  uninstall   Remove HAProxy-WI (with options to keep data)"
    echo "  repair      Fix broken installation or components"
    echo "  update      Pull latest changes and rebuild"
    echo "  status      Show status of all components and services"
    echo "  help        Show this help message"
    echo ""
    echo "Examples:"
    echo "  sudo $0 install      # Fresh install"
    echo "  sudo $0 status       # Check everything"
    echo "  sudo $0 repair       # Fix issues"
    echo "  sudo $0 update       # Update to latest"
    echo "  sudo $0 uninstall    # Remove"
    echo ""
}

# ─── Main ─────────────────────────────────────────────────────────────────────

main() {
    local cmd="${1:-help}"

    case "$cmd" in
        install)    do_install ;;
        uninstall)  do_uninstall ;;
        repair)     do_repair ;;
        update)     do_update ;;
        status)     do_status ;;
        help|-h|--help) usage ;;
        *)
            err "Unknown command: $cmd"
            usage
            exit 1
            ;;
    esac
}

main "$@"
