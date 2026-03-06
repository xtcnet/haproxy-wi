from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.proxy import Proxy
from app.models.server import Server
from app.models.certificate import Certificate
from app.models.node import Node
from app.models.user import User
from app.schemas.dashboard import DashboardStats
from app.auth.dependencies import get_current_user

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/stats", response_model=DashboardStats)
async def get_stats(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    total_proxies = (await db.execute(select(func.count(Proxy.id)))).scalar() or 0
    active_proxies = (
        await db.execute(select(func.count(Proxy.id)).where(Proxy.enabled == True))
    ).scalar() or 0
    total_servers = (await db.execute(select(func.count(Server.id)))).scalar() or 0
    active_servers = (
        await db.execute(select(func.count(Server.id)).where(Server.enabled == True))
    ).scalar() or 0
    total_certificates = (await db.execute(select(func.count(Certificate.id)))).scalar() or 0
    soon = datetime.now(timezone.utc) + timedelta(days=30)
    expiring_certificates = (
        await db.execute(select(func.count(Certificate.id)).where(Certificate.expires_at <= soon))
    ).scalar() or 0
    total_nodes = (await db.execute(select(func.count(Node.id)))).scalar() or 0
    active_nodes = (
        await db.execute(select(func.count(Node.id)).where(Node.is_active == True))
    ).scalar() or 0

    return DashboardStats(
        total_proxies=total_proxies,
        active_proxies=active_proxies,
        total_servers=total_servers,
        active_servers=active_servers,
        total_certificates=total_certificates,
        expiring_certificates=expiring_certificates,
        total_nodes=total_nodes,
        active_nodes=active_nodes,
    )
