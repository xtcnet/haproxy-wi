import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.proxy import Proxy
from app.models.user import User
from app.schemas.proxy import ProxyCreate, ProxyUpdate, ProxyResponse
from app.auth.dependencies import get_current_user
from app.services.config_generator import write_config
from app.services.haproxy import reload_haproxy

router = APIRouter(prefix="/proxies", tags=["proxies"])


@router.get("", response_model=list[ProxyResponse])
async def list_proxies(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    result = await db.execute(select(Proxy).order_by(Proxy.created_at.desc()))
    return result.scalars().all()


@router.get("/{proxy_id}", response_model=ProxyResponse)
async def get_proxy(proxy_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    result = await db.execute(select(Proxy).where(Proxy.id == proxy_id))
    proxy = result.scalar_one_or_none()
    if not proxy:
        raise HTTPException(status_code=404, detail="Proxy not found")
    return proxy


@router.post("", response_model=ProxyResponse, status_code=201)
async def create_proxy(data: ProxyCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    proxy = Proxy(**data.model_dump())
    db.add(proxy)
    await db.commit()
    await db.refresh(proxy)
    await write_config(db)
    await reload_haproxy()
    return proxy


@router.put("/{proxy_id}", response_model=ProxyResponse)
async def update_proxy(
    proxy_id: uuid.UUID, data: ProxyUpdate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
):
    result = await db.execute(select(Proxy).where(Proxy.id == proxy_id))
    proxy = result.scalar_one_or_none()
    if not proxy:
        raise HTTPException(status_code=404, detail="Proxy not found")

    for key, value in data.model_dump().items():
        setattr(proxy, key, value)

    await db.commit()
    await db.refresh(proxy)
    await write_config(db)
    await reload_haproxy()
    return proxy


@router.delete("/{proxy_id}")
async def delete_proxy(
    proxy_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
):
    result = await db.execute(select(Proxy).where(Proxy.id == proxy_id))
    proxy = result.scalar_one_or_none()
    if not proxy:
        raise HTTPException(status_code=404, detail="Proxy not found")

    await db.delete(proxy)
    await db.commit()
    await write_config(db)
    await reload_haproxy()
    return {"ok": True}
