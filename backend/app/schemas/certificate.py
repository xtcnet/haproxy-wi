import uuid
from datetime import datetime

from pydantic import BaseModel


class CertificateBase(BaseModel):
    name: str
    domain: str


class CertificateCreate(CertificateBase):
    cert_pem: str
    key_pem: str
    chain_pem: str | None = None


class CertificateResponse(CertificateBase):
    id: uuid.UUID
    expires_at: datetime
    created_at: datetime

    class Config:
        from_attributes = True
