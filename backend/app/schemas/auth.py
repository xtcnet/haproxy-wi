from pydantic import BaseModel


class RegisterBeginRequest(BaseModel):
    username: str
    display_name: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LoginBeginRequest(BaseModel):
    username: str


class PasswordRegisterRequest(BaseModel):
    username: str
    display_name: str
    password: str


class PasswordLoginRequest(BaseModel):
    username: str
    password: str
