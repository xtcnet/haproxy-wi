import uuid
from datetime import datetime

from pydantic import BaseModel


class ServerInProxy(BaseModel):
    id: uuid.UUID
    name: str
    address: str
    port: int
    weight: int
    max_connections: int
    enabled: bool

    class Config:
        from_attributes = True


class ProxyBase(BaseModel):
    name: str
    mode: str = "http"
    bind_address: str = "*"
    bind_port: int
    ssl_enabled: bool = False
    certificate_id: uuid.UUID | None = None
    algorithm: str = "roundrobin"
    health_check: bool = True
    health_check_path: str = "/"
    enabled: bool = True


class ProxyCreate(ProxyBase):
    pass


class ProxyUpdate(ProxyBase):
    pass


class ProxyResponse(ProxyBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime
    servers: list[ServerInProxy] = []

    class Config:
        from_attributes = True
