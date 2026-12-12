"""Pydantic schemas for authentication, email OTP verification, and password reset."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., max_length=255)
    password: str = Field(..., min_length=8, max_length=128)
    accept_terms: bool = True


class VerifyEmailRequest(BaseModel):
    email: str = Field(..., max_length=255)
    otp: str = Field(..., min_length=6, max_length=6, pattern=r"^\d{6}$")


class ResendOtpRequest(BaseModel):
    email: str = Field(..., max_length=255)


class LoginRequest(BaseModel):
    email: str = Field(..., max_length=255)
    password: str = Field(..., min_length=1, max_length=128)
    remember_me: bool = True


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., max_length=255)


class VerifyResetOtpRequest(BaseModel):
    email: str = Field(..., max_length=255)
    otp: str = Field(..., min_length=6, max_length=6, pattern=r"^\d{6}$")


class ResetPasswordRequest(BaseModel):
    email: str = Field(..., max_length=255)
    reset_token: str = Field(..., min_length=16, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=128)


class UserResponse(BaseModel):
    id: str
    username: str
    email: str
    is_email_verified: bool
    is_active: bool
    session_count: int
    last_login_at: Optional[datetime] = None
    created_at: datetime
    csrf_token: Optional[str] = None


class RegisterResponse(BaseModel):
    message: str
    email: str
    requires_verification: bool = True
    resend_cooldown_seconds: int = 60
    user: UserResponse


class MessageResponse(BaseModel):
    message: str
    resend_cooldown_seconds: Optional[int] = None


class AuthSessionResponse(BaseModel):
    message: str
    user: UserResponse
    csrf_token: str


class VerifyResetOtpResponse(BaseModel):
    message: str
    reset_token: str


class LogoutResponse(BaseModel):
    message: str
