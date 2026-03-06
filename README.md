# HAProxy-WI

A full-stack web interface for managing HAProxy, inspired by [Roxy-WI](https://github.com/roxy-wi/roxy-wi). Built with React, FastAPI, PostgreSQL, and Redis. Features passwordless authentication via WebAuthn passkeys, live HAProxy stats, automatic config generation, SSL certificate management, and cluster node tracking.

---

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Screenshots](#screenshots)
- [Requirements](#requirements)
- [Quick Start](#quick-start)
- [Installation](#installation)
  - [Automated Setup (Ubuntu)](#automated-setup-ubuntu)
  - [Manual Setup (Docker Compose)](#manual-setup-docker-compose)
  - [Windows Setup](#windows-setup)
- [Configuration](#configuration)
- [Usage](#usage)
  - [First Login](#first-login)
  - [Managing Proxies](#managing-proxies)
  - [Managing Backend Servers](#managing-backend-servers)
  - [SSL Certificates](#ssl-certificates)
  - [Cluster Nodes](#cluster-nodes)
  - [HAProxy Stats & Logs](#haproxy-stats--logs)
  - [User Management](#user-management)
- [API Reference](#api-reference)
- [Project Structure](#project-structure)
- [Services & Ports](#services--ports)
- [Environment Variables](#environment-variables)
- [Management Commands](#management-commands)
- [Troubleshooting](#troubleshooting)
- [Security Considerations](#security-considerations)
- [License](#license)

---

## Features

### Proxy Management
- Create and manage **HTTP** and **TCP** proxies through a web UI
- Configure bind address, port, load balancing algorithm (round robin, least connections, source hash)
- Toggle health checks with custom paths
- Enable/disable proxies without deleting them
- Automatic HAProxy configuration generation and hot-reload

### Backend Servers
- Add backend servers to any proxy
- Configure weight, max connections, and enable/disable per server
- Filter servers by proxy
- Changes automatically regenerate HAProxy config and trigger reload

### SSL Certificates
- Upload PEM certificates, private keys, and optional chain files
- Automatic expiration date extraction from X.509 certificates
- Certificates written to HAProxy cert directory for SSL termination
- Associate certificates with proxies for HTTPS frontends

### Monitoring
- **Dashboard** with real-time stats: proxy count, server count, certificate status, node count
- **Live HAProxy stats** table showing frontends, backends, and individual servers with session counts and traffic
- **Log viewer** for HAProxy errors
- **Config viewer** showing the current generated HAProxy configuration

### Cluster Nodes
- Register and track HAProxy cluster nodes
- Monitor active/inactive status and last-seen timestamps

### Authentication
- **Passwordless login** using WebAuthn/FIDO2 passkeys (fingerprint, security key, platform authenticator)
- No passwords stored anywhere
- JWT token-based session management
- Challenge storage in Redis with automatic expiry

### User Management
- Admin-only user creation and deletion
- Role-based access (admin/user)
- Passkey registration status tracking

---

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Frontend   │────▶│   Backend   │────▶│  PostgreSQL  │
│  React/Vite  │     │   FastAPI   │     │   Database   │
│  Tabler UI   │     │   Uvicorn   │     │              │
│  port 3000   │     │  port 8000  │     │  port 5432   │
└─────────────┘     └──────┬──────┘     └─────────────┘
                           │
                    ┌──────┴──────┐
                    │             │
              ┌─────▼─────┐ ┌────▼────┐
              │   Redis    │ │ HAProxy │
              │  Challenges│ │  Proxy  │
              │  port 6379 │ │ 80/443  │
              └───────────┘ │  8404   │
                            └─────────┘
```

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Frontend | React 18, Vite, Tabler CSS, @simplewebauthn/browser | Admin dashboard UI |
| Backend | FastAPI, SQLAlchemy 2.0 (async), Uvicorn | REST API, config generation |
| Database | PostgreSQL 16 | Persistent storage for proxies, servers, certs, users |
| Cache | Redis 7 | WebAuthn challenge storage with TTL |
| Proxy | HAProxy 2.9 | The managed load balancer |
| Auth | py-webauthn, python-jose (JWT) | Passwordless WebAuthn + JWT sessions |

---

## Requirements

### Minimum System Requirements

| Resource | Minimum | Recommended |
|----------|---------|-------------|
| RAM | 1 GB | 2 GB+ |
| Disk | 2 GB free | 5 GB+ |
| CPU | 1 core | 2+ cores |
| OS | Ubuntu 14.04+ / Any Linux with Docker | Ubuntu 20.04+ |

### Software Requirements

- **Docker** >= 20.10
- **Docker Compose** >= 2.0 (plugin or standalone)
- **Git** (for cloning the repository)

> The automated setup script installs all software requirements automatically.

---

## Quick Start

### One-line install (Ubuntu)

```bash
git clone https://github.com/xtcnet/haproxy-wi.git /opt/haproxy-wi
cd /opt/haproxy-wi
sudo ./setup.sh install
```

### One-line install (any system with Docker)

```bash
git clone https://github.com/xtcnet/haproxy-wi.git
cd haproxy-wi
cp .env.example .env
# Edit .env with your settings
docker compose up --build -d
```

After installation, open **http://localhost:3000/register** to create your first account.

---

## Installation

### Automated Setup (Ubuntu)

The `setup.sh` script handles everything: dependency checks, Docker installation, configuration, building, and service creation. Supports Ubuntu 14.04 through 24.04.

```bash
# Clone the repository
git clone https://github.com/xtcnet/haproxy-wi.git /opt/haproxy-wi
cd /opt/haproxy-wi

# Run the installer
sudo ./setup.sh install
```

The installer will:

1. Check system requirements (RAM, disk, CPU)
2. Install missing packages: `curl`, `git`, `openssl`, `ca-certificates`
3. Install Docker Engine (uses official apt repo for Ubuntu 18.04+, convenience script for older)
4. Install Docker Compose if not present
5. Clone/update the repository
6. Prompt for configuration:
   - **WebAuthn RP_ID** -- your domain or `localhost` for local use
   - **Frontend origin URL** -- where the UI is accessed from
   - **PostgreSQL password** -- auto-generated or custom
7. Build all Docker images
8. Start all containers and wait for health checks
9. Create a systemd service for auto-start on boot
10. Display all URLs, configuration, and credentials

#### Setup script commands

```bash
sudo ./setup.sh install     # Full installation
sudo ./setup.sh status      # Show all config, addresses, container states, health
sudo ./setup.sh update      # Pull latest code and rebuild (preserves config)
sudo ./setup.sh repair      # Interactive repair menu (7 options)
sudo ./setup.sh uninstall   # Interactive uninstall (3 levels)
sudo ./setup.sh help        # Show usage
```

#### Repair options

| Option | Description |
|--------|-------------|
| 1 | Restart all services |
| 2 | Rebuild containers (keep data) |
| 3 | Rebuild containers (reset database) |
| 4 | Fix Docker / Docker Compose installation |
| 5 | Re-pull source code and rebuild |
| 6 | Regenerate secrets in .env |
| 7 | Full repair (fix everything) |

#### Uninstall options

| Option | Description |
|--------|-------------|
| 1 | Remove containers only (keep data and config) |
| 2 | Remove containers and volumes (delete all data) |
| 3 | Full removal (containers, data, source, systemd) + optional Docker removal |

---

### Manual Setup (Docker Compose)

For systems where the automated script is not suitable.

```bash
# 1. Clone the repository
git clone https://github.com/xtcnet/haproxy-wi.git
cd haproxy-wi

# 2. Create environment file
cp .env.example .env

# 3. Edit configuration
nano .env
# At minimum, change:
#   POSTGRES_PASSWORD - set a strong password
#   SECRET_KEY - generate with: openssl rand -hex 32
#   RP_ID - your domain (or localhost for local dev)
#   RP_ORIGIN - full URL of the frontend (e.g., http://yourdomain:3000)

# 4. Build and start
docker compose up --build -d

# 5. Check status
docker compose ps
docker compose logs -f
```

---

### Windows Setup

```powershell
# Clone and enter directory
git clone https://github.com/xtcnet/haproxy-wi.git
cd haproxy-wi

# Run the PowerShell installer
.\install.ps1
```

Or manually:

```powershell
cp .env.example .env
# Edit .env
docker compose up --build -d
```

---

## Configuration

All configuration is managed through the `.env` file. Copy from `.env.example`:

```bash
cp .env.example .env
```

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `POSTGRES_USER` | `haproxy_admin` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `changeme_in_production` | PostgreSQL password (**change this**) |
| `POSTGRES_DB` | `haproxy_wi` | PostgreSQL database name |
| `DATABASE_URL` | `postgresql+asyncpg://...` | Full async database connection string |
| `REDIS_URL` | `redis://redis:6379/0` | Redis connection URL |
| `SECRET_KEY` | (generate one) | JWT signing secret (**change this**) |
| `RP_ID` | `localhost` | WebAuthn Relying Party ID (your domain) |
| `RP_NAME` | `HAProxy-WI` | WebAuthn display name |
| `RP_ORIGIN` | `http://localhost:3000` | Frontend URL for WebAuthn origin validation |
| `HAPROXY_SOCKET` | `/var/run/haproxy/admin.sock` | HAProxy stats socket path |
| `HAPROXY_CONFIG_PATH` | `/etc/haproxy/haproxy.cfg` | HAProxy configuration file path |

### Generating a Secret Key

```bash
openssl rand -hex 32
```

### WebAuthn Configuration

WebAuthn requires the `RP_ID` to match the domain where the frontend is served:

- **Local development:** `RP_ID=localhost`, `RP_ORIGIN=http://localhost:3000`
- **Production with domain:** `RP_ID=haproxy.example.com`, `RP_ORIGIN=https://haproxy.example.com:3000`
- **Production with IP:** WebAuthn generally requires a domain name. Use `localhost` for IP-only access, or put a reverse proxy with a domain in front.

---

## Usage

### First Login

1. Open **http://localhost:3000/register** (or your configured `RP_ORIGIN` + `/register`)
2. Enter a username and display name
3. Your browser will prompt you to create a passkey (fingerprint, Face ID, security key, etc.)
4. You'll be automatically logged in after registration

Subsequent logins: go to `/login`, enter your username, authenticate with your passkey.

### Managing Proxies

Navigate to **Proxies** in the sidebar.

**Create a new proxy:**
1. Click **New Proxy**
2. Fill in:
   - **Name** -- unique identifier (e.g., `web-app`)
   - **Mode** -- `HTTP` or `TCP`
   - **Bind Address** -- listen address (`*` for all interfaces)
   - **Bind Port** -- listen port (e.g., `8080`)
   - **Algorithm** -- `Round Robin`, `Least Connections`, or `Source`
   - **Health Check** -- enable with custom path (e.g., `/health`)
   - **SSL** -- enable and select an uploaded certificate
3. Click **Save**

The HAProxy configuration is automatically regenerated and HAProxy is reloaded.

**Edit or delete** proxies using the action buttons in the table.

### Managing Backend Servers

Navigate to **Servers** in the sidebar.

1. Click **Add Server**
2. Fill in:
   - **Name** -- server identifier (e.g., `web-1`)
   - **Address** -- IP or hostname (e.g., `10.0.0.10`)
   - **Port** -- backend port (e.g., `8080`)
   - **Weight** -- load balancing weight (1-256)
   - **Proxy** -- select which proxy this server belongs to
3. Click **Add**

Use the proxy filter dropdown to view servers for a specific proxy.

### SSL Certificates

Navigate to **Certificates** in the sidebar.

1. Click **Upload Certificate**
2. Provide:
   - **Name** -- friendly name
   - **Domain** -- the certificate's domain (e.g., `example.com`)
   - **Certificate PEM** -- paste the certificate content
   - **Private Key PEM** -- paste the private key
   - **Chain PEM** -- (optional) intermediate CA chain
3. Click **Upload**

The certificate is saved to the database and written to `/etc/haproxy/certs/` as a combined PEM file. The expiration date is automatically extracted.

### Cluster Nodes

Navigate to **Nodes** in the sidebar to register and monitor HAProxy cluster nodes. Add nodes by name, address, and SSH port.

### HAProxy Stats & Logs

- **Dashboard** -- overview cards with counts + live HAProxy stats table
- **Logs** -- view HAProxy error log output, with refresh
- **Config** -- view the current generated `haproxy.cfg`, with reload button

### User Management

Navigate to **Users** in the sidebar (admin only for create/delete).

- View all users with their role, passkey registration status, and creation date
- Create new users (they'll need to register a passkey before they can log in)
- Delete users (cannot delete yourself)

---

## API Reference

The backend provides a full REST API with interactive Swagger documentation at:

```
http://localhost:8000/docs
```

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/health` | Health check |
| **Auth** | | |
| `POST` | `/api/auth/register/begin` | Start WebAuthn registration |
| `POST` | `/api/auth/register/complete` | Complete registration |
| `POST` | `/api/auth/login/begin` | Start WebAuthn authentication |
| `POST` | `/api/auth/login/complete` | Complete authentication |
| `GET` | `/api/auth/me` | Get current user |
| **Proxies** | | |
| `GET` | `/api/proxies` | List all proxies |
| `GET` | `/api/proxies/{id}` | Get proxy details |
| `POST` | `/api/proxies` | Create proxy |
| `PUT` | `/api/proxies/{id}` | Update proxy |
| `DELETE` | `/api/proxies/{id}` | Delete proxy |
| **Servers** | | |
| `GET` | `/api/servers` | List servers (optional `?proxy_id=` filter) |
| `POST` | `/api/servers` | Create server |
| `PUT` | `/api/servers/{id}` | Update server |
| `DELETE` | `/api/servers/{id}` | Delete server |
| **Certificates** | | |
| `GET` | `/api/certificates` | List certificates |
| `POST` | `/api/certificates` | Upload certificate |
| `DELETE` | `/api/certificates/{id}` | Delete certificate |
| **Nodes** | | |
| `GET` | `/api/nodes` | List nodes |
| `POST` | `/api/nodes` | Add node |
| `DELETE` | `/api/nodes/{id}` | Remove node |
| **Dashboard** | | |
| `GET` | `/api/dashboard/stats` | Get dashboard statistics |
| **HAProxy** | | |
| `POST` | `/api/haproxy/reload` | Reload HAProxy |
| `GET` | `/api/haproxy/config` | Get generated config |
| `GET` | `/api/haproxy/stats` | Get live HAProxy stats |
| `GET` | `/api/haproxy/logs` | Get HAProxy error logs |
| **Users** | | |
| `GET` | `/api/users` | List users |
| `POST` | `/api/users` | Create user (admin only) |
| `DELETE` | `/api/users/{id}` | Delete user (admin only) |

All endpoints except auth registration/login and health check require a `Bearer` token in the `Authorization` header.

---

## Project Structure

```
haproxy-wi/
├── docker-compose.yml          # Container orchestration
├── .env.example                # Environment template
├── setup.sh                    # Ubuntu automated installer
├── install.sh                  # Linux/macOS quick installer
├── install.ps1                 # Windows PowerShell installer
│
├── haproxy/
│   ├── Dockerfile              # HAProxy 2.9 Alpine image
│   └── haproxy.cfg             # Default HAProxy config
│
├── backend/
│   ├── Dockerfile              # Python 3.12 slim image
│   ├── requirements.txt        # Python dependencies
│   └── app/
│       ├── main.py             # FastAPI application entry point
│       ├── config.py           # Pydantic settings from env
│       ├── database.py         # Async SQLAlchemy engine & session
│       ├── auth/
│       │   ├── dependencies.py # JWT token verification & creation
│       │   └── webauthn.py     # WebAuthn registration & authentication
│       ├── models/
│       │   ├── user.py         # User model (UUID, credentials)
│       │   ├── proxy.py        # Proxy model (frontend/backend config)
│       │   ├── server.py       # Backend server model
│       │   ├── certificate.py  # SSL certificate model
│       │   └── node.py         # Cluster node model
│       ├── schemas/
│       │   ├── auth.py         # Auth request/response schemas
│       │   ├── proxy.py        # Proxy CRUD schemas
│       │   ├── server.py       # Server CRUD schemas
│       │   ├── certificate.py  # Certificate schemas
│       │   ├── node.py         # Node schemas
│       │   ├── user.py         # User schemas
│       │   └── dashboard.py    # Dashboard stats schema
│       ├── routers/
│       │   ├── auth.py         # /api/auth/* endpoints
│       │   ├── proxies.py      # /api/proxies/* endpoints
│       │   ├── servers.py      # /api/servers/* endpoints
│       │   ├── certificates.py # /api/certificates/* endpoints
│       │   ├── nodes.py        # /api/nodes/* endpoints
│       │   ├── dashboard.py    # /api/dashboard/* endpoints
│       │   ├── haproxy.py      # /api/haproxy/* endpoints
│       │   └── users.py        # /api/users/* endpoints
│       └── services/
│           ├── haproxy.py      # HAProxy socket communication & reload
│           ├── config_generator.py  # Jinja2 HAProxy config generation
│           └── cert_manager.py # Certificate file management
│
└── frontend/
    ├── Dockerfile              # Node 20 build + Nginx serve
    ├── nginx.conf              # Nginx config with API proxy
    ├── package.json            # NPM dependencies
    ├── vite.config.js          # Vite dev server & proxy config
    ├── index.html              # HTML entry point
    └── src/
        ├── main.jsx            # React entry with router
        ├── App.jsx             # Routes and auth protection
        ├── api/
        │   ├── client.js       # Axios instance with JWT interceptor
        │   ├── auth.js         # Auth API calls
        │   ├── proxies.js      # Proxy CRUD API calls
        │   ├── servers.js      # Server CRUD API calls
        │   ├── certificates.js # Certificate API calls
        │   ├── nodes.js        # Node API calls
        │   ├── dashboard.js    # Dashboard stats API call
        │   ├── haproxy.js      # HAProxy control API calls
        │   └── users.js        # User management API calls
        ├── context/
        │   └── AuthContext.jsx  # Auth state provider
        ├── components/
        │   ├── Layout.jsx      # Page layout with sidebar
        │   └── Sidebar.jsx     # Navigation sidebar
        └── pages/
            ├── Login.jsx       # WebAuthn login page
            ├── Register.jsx    # WebAuthn registration page
            ├── Dashboard.jsx   # Stats cards + live HAProxy table
            ├── Proxies.jsx     # Proxy list with actions
            ├── ProxyForm.jsx   # Create/edit proxy form
            ├── Servers.jsx     # Server list with inline add form
            ├── Certificates.jsx # Certificate list with upload form
            ├── Nodes.jsx       # Cluster node management
            ├── Logs.jsx        # HAProxy log viewer
            ├── Config.jsx      # HAProxy config viewer
            └── Users.jsx       # User management
```

---

## Services & Ports

| Service | Container Port | Host Port | URL |
|---------|---------------|-----------|-----|
| Frontend (Nginx) | 80 | **3000** | `http://localhost:3000` |
| Backend (Uvicorn) | 8000 | **8000** | `http://localhost:8000` |
| HAProxy (managed) | 80 | **80** | `http://localhost` |
| HAProxy (HTTPS) | 443 | **443** | `https://localhost` |
| HAProxy Stats | 8404 | **8404** | `http://localhost:8404/stats` |
| PostgreSQL | 5432 | **5432** | `localhost:5432` |
| Redis | 6379 | **6379** | `localhost:6379` |

> Replace `localhost` with your server IP for network access.

---

## Management Commands

### Systemd (after setup.sh install)

```bash
sudo systemctl status haproxy-wi      # Check service status
sudo systemctl start haproxy-wi       # Start services
sudo systemctl stop haproxy-wi        # Stop services
sudo systemctl restart haproxy-wi     # Restart services
```

### Docker Compose

```bash
cd /opt/haproxy-wi   # or your install directory

docker compose ps                     # List containers
docker compose logs -f                # Follow all logs
docker compose logs -f backend        # Follow backend logs only
docker compose logs -f haproxy        # Follow HAProxy logs only
docker compose restart                # Restart all
docker compose restart backend        # Restart one service
docker compose down                   # Stop and remove containers
docker compose down -v                # Stop, remove containers and volumes
docker compose up --build -d          # Rebuild and start
```

### Setup Script

```bash
sudo ./setup.sh status               # Full diagnostic with all config and addresses
sudo ./setup.sh update               # Pull latest and rebuild
sudo ./setup.sh repair               # Interactive repair menu
sudo ./setup.sh uninstall            # Interactive uninstall
```

---

## Troubleshooting

### Backend won't start

```bash
docker compose logs backend
```

Common causes:
- PostgreSQL not ready yet (check `docker compose logs postgres`)
- Invalid `DATABASE_URL` in `.env`
- Port 8000 already in use

### Frontend shows blank page

```bash
docker compose logs frontend
```

Check that:
- Backend is running and accessible at port 8000
- Nginx config is proxying `/api/` correctly
- Browser console for JavaScript errors

### WebAuthn registration fails

- `RP_ID` must match the domain in the browser's address bar
- `RP_ORIGIN` must match the exact origin (protocol + domain + port)
- WebAuthn requires HTTPS in production (localhost is exempt)
- Ensure Redis is running (challenges are stored there)

### HAProxy stats empty

```bash
docker compose exec haproxy haproxy -c -f /etc/haproxy/haproxy.cfg
docker compose logs haproxy
```

Check that the stats socket is accessible:
```bash
docker compose exec backend socat UNIX-CONNECT:/var/run/haproxy/admin.sock STDIO <<< "show info"
```

### Cannot connect to PostgreSQL

```bash
docker compose exec postgres pg_isready -U haproxy_admin
docker compose logs postgres
```

### Reset everything

```bash
docker compose down -v              # Remove all containers and volumes
docker compose up --build -d        # Fresh start
```

Or via setup script:
```bash
sudo ./setup.sh repair              # Select option 3 (rebuild with DB reset)
```

---

## Security Considerations

- **Change default secrets**: Always set a unique `SECRET_KEY` and `POSTGRES_PASSWORD` in production
- **WebAuthn**: No passwords are stored. Authentication uses public-key cryptography
- **JWT tokens**: Signed with HS256, expire after 24 hours (configurable via `access_token_expire_minutes`)
- **HTTPS**: For production, put the frontend behind a reverse proxy with TLS. WebAuthn requires HTTPS (except on localhost)
- **Database credentials**: The `.env` file contains secrets -- ensure it has restrictive permissions (`chmod 600 .env`)
- **Admin access**: User creation and deletion require admin role. The first registered user should be promoted to admin via database if needed
- **Certificate private keys**: Stored in the database and on disk. Ensure proper access controls on the host

### Making the first user an admin

After registering your first account, connect to PostgreSQL and update:

```bash
docker compose exec postgres psql -U haproxy_admin -d haproxy_wi \
  -c "UPDATE users SET is_admin = true WHERE username = 'your_username';"
```

---

## License

This project is open source. See individual dependency licenses for third-party components.
