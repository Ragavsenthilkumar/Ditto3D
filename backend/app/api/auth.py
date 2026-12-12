"""Authentication, email OTP verification, and password reset API routes."""

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.dependencies import (
    get_auth_service,
    get_current_session,
    require_csrf,
)
from app.db.database import get_db
from app.db.models import User
from app.schemas.auth import (
    AuthSessionResponse,
    ForgotPasswordRequest,
    LoginRequest,
    LogoutResponse,
    MessageResponse,
    RegisterRequest,
    RegisterResponse,
    ResendOtpRequest,
    ResetPasswordRequest,
    UserResponse,
    VerifyEmailRequest,
    VerifyResetOtpRequest,
    VerifyResetOtpResponse,
)
from app.services.auth_service import (
    AuthError,
    AuthService,
    AuthenticatedSession,
    IssuedTokens,
)
from app.services.rate_limit import client_ip, rate_limiter

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _to_user_response(user: User, csrf_token: str | None = None) -> UserResponse:
    return UserResponse(
        id=user.id,
        username=user.username,
        email=user.email,
        is_email_verified=user.is_email_verified,
        is_active=user.is_active,
        session_count=user.session_count,
        last_login_at=user.last_login_at,
        created_at=user.created_at,
        csrf_token=csrf_token,
    )


def _set_auth_cookies(
    response: Response, issued: IssuedTokens, settings: Settings
) -> None:
    response.set_cookie(
        key=settings.DITTO3D_AUTH_COOKIE_NAME,
        value=issued.raw_session_token,
        max_age=issued.max_age_seconds,
        httponly=True,
        secure=settings.DITTO3D_COOKIE_SECURE,
        samesite=settings.DITTO3D_COOKIE_SAMESITE,
        path="/",
    )
    response.set_cookie(
        key=settings.DITTO3D_CSRF_COOKIE_NAME,
        value=issued.raw_csrf_token,
        max_age=issued.max_age_seconds,
        httponly=False,
        secure=settings.DITTO3D_COOKIE_SECURE,
        samesite=settings.DITTO3D_COOKIE_SAMESITE,
        path="/",
    )


def _clear_auth_cookies(response: Response, settings: Settings) -> None:
    response.delete_cookie(key=settings.DITTO3D_AUTH_COOKIE_NAME, path="/")
    response.delete_cookie(key=settings.DITTO3D_CSRF_COOKIE_NAME, path="/")


@router.post("/register", response_model=RegisterResponse, status_code=201)
def register(
    payload: RegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
    auth_service: AuthService = Depends(get_auth_service),
    settings: Settings = Depends(get_settings),
) -> RegisterResponse:
    """Register a pending Ditto3D account and send a 6-digit email verification OTP."""
    rate_limiter.check("register", client_ip(request), limit=10, window_seconds=300)
    try:
        user = auth_service.register_user(
            db,
            username=payload.username,
            email=payload.email,
            password=payload.password,
            accept_terms=payload.accept_terms,
        )
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    return RegisterResponse(
        message="Verification code sent to your email. Please enter the 6-digit OTP to activate your account.",
        email=user.email,
        requires_verification=True,
        resend_cooldown_seconds=settings.DITTO3D_OTP_RESEND_COOLDOWN_SECONDS,
        user=_to_user_response(user),
    )


@router.post("/verify-email", response_model=MessageResponse)
def verify_email(
    payload: VerifyEmailRequest,
    request: Request,
    db: Session = Depends(get_db),
    auth_service: AuthService = Depends(get_auth_service),
) -> MessageResponse:
    """Verify a user's email address with the 6-digit OTP."""
    rate_limiter.check("verify_email", client_ip(request), limit=15, window_seconds=300)
    try:
        auth_service.verify_email_otp(db, email=payload.email, otp=payload.otp)
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    return MessageResponse(
        message="Email verified successfully! You can now log in."
    )


@router.post("/resend-verification", response_model=MessageResponse)
def resend_verification(
    payload: ResendOtpRequest,
    request: Request,
    db: Session = Depends(get_db),
    auth_service: AuthService = Depends(get_auth_service),
    settings: Settings = Depends(get_settings),
) -> MessageResponse:
    """Resend a 6-digit email verification OTP with cooldown enforcement."""
    rate_limiter.check("resend_verify", client_ip(request), limit=8, window_seconds=300)
    try:
        auth_service.resend_verification_otp(db, email=payload.email)
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    return MessageResponse(
        message="A new verification code has been sent to your email.",
        resend_cooldown_seconds=settings.DITTO3D_OTP_RESEND_COOLDOWN_SECONDS,
    )


@router.post("/login", response_model=AuthSessionResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    auth_service: AuthService = Depends(get_auth_service),
    settings: Settings = Depends(get_settings),
) -> AuthSessionResponse:
    """Authenticate a verified user and issue HttpOnly session + CSRF cookies."""
    rate_limiter.check("login", client_ip(request), limit=15, window_seconds=300)
    try:
        user, _session, issued = auth_service.login_user(
            db,
            email=payload.email,
            password=payload.password,
            remember_me=payload.remember_me,
        )
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    _set_auth_cookies(response, issued, settings)
    return AuthSessionResponse(
        message="Logged in successfully.",
        user=_to_user_response(user),
        csrf_token=issued.raw_csrf_token,
    )


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
    auth_service: AuthService = Depends(get_auth_service),
    settings: Settings = Depends(get_settings),
) -> MessageResponse:
    """Request a 6-digit password reset OTP (generic response prevents user enumeration)."""
    rate_limiter.check("forgot_pw", client_ip(request), limit=8, window_seconds=300)
    try:
        auth_service.request_password_reset(db, email=payload.email)
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    return MessageResponse(
        message="If an account exists with this email, a 6-digit reset code has been sent.",
        resend_cooldown_seconds=settings.DITTO3D_OTP_RESEND_COOLDOWN_SECONDS,
    )


@router.post("/verify-reset-otp", response_model=VerifyResetOtpResponse)
def verify_reset_otp(
    payload: VerifyResetOtpRequest,
    request: Request,
    db: Session = Depends(get_db),
    auth_service: AuthService = Depends(get_auth_service),
) -> VerifyResetOtpResponse:
    """Verify a password reset OTP and issue a short-lived single-use reset token."""
    rate_limiter.check("verify_reset", client_ip(request), limit=15, window_seconds=300)
    try:
        reset_token = auth_service.verify_password_reset_otp(
            db, email=payload.email, otp=payload.otp
        )
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    return VerifyResetOtpResponse(
        message="Code verified. Please enter your new password.",
        reset_token=reset_token,
    )


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
    auth_service: AuthService = Depends(get_auth_service),
) -> MessageResponse:
    """Reset password using a verified reset token and revoke all active sessions."""
    rate_limiter.check("reset_pw", client_ip(request), limit=10, window_seconds=300)
    try:
        auth_service.reset_password(
            db,
            email=payload.email,
            reset_token=payload.reset_token,
            new_password=payload.new_password,
        )
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    return MessageResponse(
        message="Your password has been reset successfully. Please log in with your new password."
    )


@router.post("/logout", response_model=LogoutResponse)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    auth: AuthenticatedSession = Depends(get_current_session),
    auth_service: AuthService = Depends(get_auth_service),
    settings: Settings = Depends(get_settings),
) -> LogoutResponse:
    """Revoke the current server session and clear cookies."""
    require_csrf(request, auth, auth_service, settings)
    auth_service.revoke_session(db, auth.session)
    _clear_auth_cookies(response, settings)
    return LogoutResponse(message="Logged out successfully.")


@router.get("/me", response_model=UserResponse)
def me(
    request: Request,
    auth: AuthenticatedSession = Depends(get_current_session),
    settings: Settings = Depends(get_settings),
) -> UserResponse:
    """Return the currently authenticated user."""
    csrf_token = request.cookies.get(settings.DITTO3D_CSRF_COOKIE_NAME)
    return _to_user_response(auth.user, csrf_token=csrf_token)


@router.post("/refresh", response_model=AuthSessionResponse)
def refresh(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    auth: AuthenticatedSession = Depends(get_current_session),
    auth_service: AuthService = Depends(get_auth_service),
    settings: Settings = Depends(get_settings),
) -> AuthSessionResponse:
    """Rotate the session token and extend expiration."""
    require_csrf(request, auth, auth_service, settings)
    issued = auth_service.refresh_session(db, auth.session)
    _set_auth_cookies(response, issued, settings)
    return AuthSessionResponse(
        message="Session refreshed.",
        user=_to_user_response(auth.user),
        csrf_token=issued.raw_csrf_token,
    )
