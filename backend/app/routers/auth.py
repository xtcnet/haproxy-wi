from passlib.hash import bcrypt

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.schemas.auth import (
    RegisterBeginRequest,
    LoginBeginRequest,
    TokenResponse,
    PasswordRegisterRequest,
    PasswordLoginRequest,
)
from app.schemas.user import UserResponse
from app.auth.webauthn import (
    create_registration_options,
    verify_registration,
    create_authentication_options,
    verify_authentication,
)
from app.auth.dependencies import get_current_user, create_access_token

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register/begin")
async def register_begin(data: RegisterBeginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.username == data.username))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Username already exists")

    user = User(username=data.username, display_name=data.display_name, is_admin=False)
    db.add(user)
    await db.commit()
    await db.refresh(user)

    options = await create_registration_options(str(user.id), user.username, user.display_name)
    return options


@router.post("/register/complete")
async def register_complete(body: dict, db: AsyncSession = Depends(get_db)):
    username = body.get("username")
    credential = body.get("credential")
    if not username or not credential:
        raise HTTPException(status_code=400, detail="Missing username or credential")

    result = await db.execute(select(User).where(User.username == username))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    try:
        cred_id, public_key, sign_count = await verify_registration(username, credential)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    user.credential_id = cred_id
    user.public_key = public_key
    user.sign_count = sign_count
    await db.commit()

    token = create_access_token(user.id)
    return TokenResponse(access_token=token)


@router.post("/login/begin")
async def login_begin(data: LoginBeginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.username == data.username))
    user = result.scalar_one_or_none()
    if not user or not user.credential_id:
        raise HTTPException(status_code=404, detail="User not found or no credential registered")

    options = await create_authentication_options(user.username, user.credential_id)
    return options


@router.post("/login/complete")
async def login_complete(body: dict, db: AsyncSession = Depends(get_db)):
    username = body.get("username")
    credential = body.get("credential")
    if not username or not credential:
        raise HTTPException(status_code=400, detail="Missing username or credential")

    result = await db.execute(select(User).where(User.username == username))
    user = result.scalar_one_or_none()
    if not user or not user.credential_id:
        raise HTTPException(status_code=404, detail="User not found")

    try:
        new_sign_count = await verify_authentication(
            username, credential, user.credential_id, user.public_key, user.sign_count
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    user.sign_count = new_sign_count
    await db.commit()

    token = create_access_token(user.id)
    return TokenResponse(access_token=token)


@router.post("/password/register", response_model=TokenResponse)
async def password_register(data: PasswordRegisterRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.username == data.username))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Username already exists")

    user = User(
        username=data.username,
        display_name=data.display_name,
        is_admin=False,
        password_hash=bcrypt.hash(data.password),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    token = create_access_token(user.id)
    return TokenResponse(access_token=token)


@router.post("/password/login", response_model=TokenResponse)
async def password_login(data: PasswordLoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.username == data.username))
    user = result.scalar_one_or_none()
    if not user or not user.password_hash:
        raise HTTPException(status_code=401, detail="Invalid username or password")

    if not bcrypt.verify(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password")

    token = create_access_token(user.id)
    return TokenResponse(access_token=token)


@router.get("/me", response_model=UserResponse)
async def get_me(user: User = Depends(get_current_user)):
    return UserResponse(
        id=user.id,
        username=user.username,
        display_name=user.display_name,
        is_admin=user.is_admin,
        created_at=user.created_at,
        has_credential=user.credential_id is not None,
    )
