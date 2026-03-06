import uuid
from datetime import datetime

from pydantic import BaseModel


class UserBase(BaseModel):
    username: str
    display_name: str


class UserCreate(UserBase):
    is_admin: bool = False


class UserResponse(UserBase):
    id: uuid.UUID
    is_admin: bool
    created_at: datetime
    has_credential: bool = False

    class Config:
        from_attributes = True
