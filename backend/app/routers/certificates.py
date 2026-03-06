import uuid

from cryptography import x509
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.certificate import Certificate
from app.models.user import User
from app.schemas.certificate import CertificateCreate, CertificateResponse
from app.auth.dependencies import get_current_user
from app.services.cert_manager import write_certificate, delete_certificate_file

router = APIRouter(prefix="/certificates", tags=["certificates"])


@router.get("", response_model=list[CertificateResponse])
async def list_certificates(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    result = await db.execute(select(Certificate).order_by(Certificate.created_at.desc()))
    return result.scalars().all()


@router.post("", response_model=CertificateResponse, status_code=201)
async def create_certificate(
    data: CertificateCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
):
    try:
        cert_obj = x509.load_pem_x509_certificate(data.cert_pem.encode())
        expires_at = cert_obj.not_valid_after_utc
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid certificate PEM")

    cert = Certificate(
        name=data.name,
        domain=data.domain,
        cert_pem=data.cert_pem,
        key_pem=data.key_pem,
        chain_pem=data.chain_pem,
        expires_at=expires_at,
    )
    db.add(cert)
    await db.commit()
    await db.refresh(cert)

    write_certificate(data.domain, data.cert_pem, data.key_pem, data.chain_pem)
    return cert


@router.delete("/{cert_id}")
async def delete_certificate(
    cert_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
):
    result = await db.execute(select(Certificate).where(Certificate.id == cert_id))
    cert = result.scalar_one_or_none()
    if not cert:
        raise HTTPException(status_code=404, detail="Certificate not found")

    delete_certificate_file(cert.domain)
    await db.delete(cert)
    await db.commit()
    return {"ok": True}
