"""Pydantic schemas for authentication requests and responses."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., max_length=255)
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


class UserResponse(BaseModel):
    id: str
    username: str
    email: str
    is_active: bool
    session_count: int
    last_login_at: Optional[datetime] = None
    created_at: datetime


class RegisterResponse(BaseModel):
    message: str
    user: UserResponse


class AuthSessionResponse(BaseModel):
    message: str
    user: UserResponse
    csrf_token: str


class LogoutResponse(BaseModel):
    message: str
