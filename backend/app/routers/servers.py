import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.server import Server
from app.models.user import User
from app.schemas.server import ServerCreate, ServerUpdate, ServerResponse
from app.auth.dependencies import get_current_user
from app.services.config_generator import write_config
from app.services.haproxy import reload_haproxy

router = APIRouter(prefix="/servers", tags=["servers"])


@router.get("", response_model=list[ServerResponse])
async def list_servers(
    proxy_id: uuid.UUID | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = select(Server).order_by(Server.created_at.desc())
    if proxy_id:
        query = query.where(Server.proxy_id == proxy_id)
    result = await db.execute(query)
    return result.scalars().all()


@router.post("", response_model=ServerResponse, status_code=201)
async def create_server(
    data: ServerCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
):
    server = Server(**data.model_dump())
    db.add(server)
    await db.commit()
    await db.refresh(server)
    await write_config(db)
    await reload_haproxy()
    return server


@router.put("/{server_id}", response_model=ServerResponse)
async def update_server(
    server_id: uuid.UUID,
    data: ServerUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(Server).where(Server.id == server_id))
    server = result.scalar_one_or_none()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")

    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(server, key, value)

    await db.commit()
    await db.refresh(server)
    await write_config(db)
    await reload_haproxy()
    return server


@router.delete("/{server_id}")
async def delete_server(
    server_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
):
    result = await db.execute(select(Server).where(Server.id == server_id))
    server = result.scalar_one_or_none()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")

    await db.delete(server)
    await db.commit()
    await write_config(db)
    await reload_haproxy()
    return {"ok": True}
