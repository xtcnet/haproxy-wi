from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.auth.dependencies import get_current_user
from app.services.haproxy import reload_haproxy as do_reload, get_haproxy_stats, get_haproxy_logs
from app.services.config_generator import generate_config

router = APIRouter(prefix="/haproxy", tags=["haproxy"])


@router.post("/reload")
async def reload(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    success = await do_reload()
    return {"success": success}


@router.get("/config")
async def get_config(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    config = await generate_config(db)
    return {"config": config}


@router.get("/stats")
async def stats(user: User = Depends(get_current_user)):
    data = await get_haproxy_stats()
    return data


@router.get("/logs")
async def logs(lines: int = 100, user: User = Depends(get_current_user)):
    data = await get_haproxy_logs(lines)
    return {"logs": data}
