from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql+asyncpg://haproxy_admin:changeme@postgres:5432/haproxy_wi"
    redis_url: str = "redis://redis:6379/0"
    secret_key: str = "change-this-secret"
    rp_id: str = "localhost"
    rp_name: str = "HAProxy-WI"
    rp_origin: str = "http://localhost:3000"
    haproxy_config_path: str = "/etc/haproxy/haproxy.cfg"
    haproxy_socket: str = "/var/run/haproxy/admin.sock"
    access_token_expire_minutes: int = 1440

    class Config:
        env_file = ".env"


settings = Settings()
