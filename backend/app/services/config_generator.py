from jinja2 import Template
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.proxy import Proxy
from app.models.certificate import Certificate

HAPROXY_TEMPLATE = Template("""global
    log stdout format raw local0
    maxconn 4096
    stats socket /var/run/haproxy/admin.sock mode 660 level admin expose-fd listeners
    stats timeout 30s

defaults
    log     global
    mode    http
    option  httplog
    option  dontlognull
    timeout connect 5000ms
    timeout client  50000ms
    timeout server  50000ms

frontend stats
    bind *:8404
    stats enable
    stats uri /stats
    stats refresh 10s
    stats admin if TRUE
{% for proxy in proxies %}
{% if proxy.enabled %}

frontend {{ proxy.name }}_frontend
    bind {{ proxy.bind_address }}:{{ proxy.bind_port }}{% if proxy.ssl_enabled and proxy.cert_path %} ssl crt {{ proxy.cert_path }}{% endif %}

    mode {{ proxy.mode }}
{% if proxy.mode == 'http' %}
    option httplog
{% endif %}
    default_backend {{ proxy.name }}_backend

backend {{ proxy.name }}_backend
    mode {{ proxy.mode }}
    balance {{ proxy.algorithm }}
{% if proxy.health_check and proxy.mode == 'http' %}
    option httpchk GET {{ proxy.health_check_path }}
{% endif %}
{% for server in proxy.servers %}
{% if server.enabled %}
    server {{ server.name }} {{ server.address }}:{{ server.port }} weight {{ server.weight }} maxconn {{ server.max_connections }}{% if proxy.health_check %} check{% endif %}

{% endif %}
{% endfor %}
{% endif %}
{% endfor %}
""")


async def generate_config(db: AsyncSession) -> str:
    result = await db.execute(select(Proxy))
    proxies = result.scalars().all()

    proxy_data = []
    for proxy in proxies:
        cert_path = None
        if proxy.ssl_enabled and proxy.certificate_id:
            cert_result = await db.execute(
                select(Certificate).where(Certificate.id == proxy.certificate_id)
            )
            cert = cert_result.scalar_one_or_none()
            if cert:
                cert_path = f"/etc/haproxy/certs/{cert.domain}.pem"
        proxy_data.append({
            "name": proxy.name,
            "mode": proxy.mode,
            "bind_address": proxy.bind_address,
            "bind_port": proxy.bind_port,
            "ssl_enabled": proxy.ssl_enabled,
            "cert_path": cert_path,
            "algorithm": proxy.algorithm,
            "health_check": proxy.health_check,
            "health_check_path": proxy.health_check_path,
            "enabled": proxy.enabled,
            "servers": proxy.servers,
        })

    return HAPROXY_TEMPLATE.render(proxies=proxy_data)


async def write_config(db: AsyncSession) -> bool:
    config = await generate_config(db)
    try:
        with open(settings.haproxy_config_path, "w") as f:
            f.write(config)
        return True
    except Exception:
        return False
