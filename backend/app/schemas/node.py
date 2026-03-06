import uuid
from datetime import datetime

from pydantic import BaseModel


class NodeBase(BaseModel):
    name: str
    address: str
    port: int = 22


class NodeCreate(NodeBase):
    pass


class NodeResponse(NodeBase):
    id: uuid.UUID
    is_active: bool
    last_seen: datetime | None
    created_at: datetime

    class Config:
        from_attributes = True
