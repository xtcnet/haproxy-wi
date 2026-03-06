import uuid
from datetime import datetime

from pydantic import BaseModel


class ServerBase(BaseModel):
    name: str
    address: str
    port: int
    weight: int = 1
    max_connections: int = 1000
    enabled: bool = True
    proxy_id: uuid.UUID


class ServerCreate(ServerBase):
    pass


class ServerUpdate(BaseModel):
    name: str | None = None
    address: str | None = None
    port: int | None = None
    weight: int | None = None
    max_connections: int | None = None
    enabled: bool | None = None


class ServerResponse(ServerBase):
    id: uuid.UUID
    created_at: datetime

    class Config:
        from_attributes = True
