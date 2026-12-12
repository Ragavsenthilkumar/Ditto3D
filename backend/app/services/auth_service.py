"""Argon2id authentication, OTP verification, password reset, and session management."""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Optional

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.models import (
    EmailVerificationOTP,
    PasswordResetOTP,
    User,
    UserSession,
)
from app.services.email_service import (
    EmailDeliveryError,
    EmailService,
    EmailValidationError,
)
from app.utils.logger import get_logger

logger = get_logger("ditto3d.auth")

EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


class AuthError(Exception):
    """Domain authentication error with HTTP status and user-safe message."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        self.message = message
        self.status_code = status_code
        super().__init__(message)


@dataclass
class AuthenticatedSession:
    user: User
    session: UserSession


@dataclass
class IssuedTokens:
    raw_session_token: str
    raw_csrf_token: str
    expires_at: datetime
    max_age_seconds: Optional[int]


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _generate_six_digit_otp() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


class AuthService:
    """Handles registration, email OTP verification, Argon2id login, password reset, and sessions."""

    def __init__(
        self,
        settings: Optional[Settings] = None,
        email_service: Optional[EmailService] = None,
    ) -> None:
        self.settings = settings or get_settings()
        self.email_service = email_service or EmailService(settings=self.settings)
        self._hasher = PasswordHasher()

    def _hmac_hash(self, value: str) -> str:
        secret = self.settings.DITTO3D_SESSION_SECRET.encode("utf-8")
        return hmac.new(secret, value.encode("utf-8"), hashlib.sha256).hexdigest()

    @staticmethod
    def validate_email_syntax(email: str) -> str:
        normalized = email.strip().lower()
        if not normalized or len(normalized) > 255 or not EMAIL_RE.match(normalized):
            raise AuthError("Please enter a valid email address.", status_code=400)
        return normalized

    def validate_email_with_domain(self, email: str) -> str:
        normalized = self.validate_email_syntax(email)
        domain = normalized.split("@", 1)[1]
        try:
            self.email_service.check_domain_mx(domain)
        except EmailValidationError as exc:
            raise AuthError(str(exc), status_code=400) from exc
        return normalized

    @staticmethod
    def validate_username(username: str) -> str:
        cleaned = username.strip()
        if len(cleaned) < 2 or len(cleaned) > 80:
            raise AuthError(
                "Full name must be between 2 and 80 characters.", status_code=400
            )
        return cleaned

    @staticmethod
    def validate_password_strength(password: str) -> None:
        if len(password) < 8 or len(password) > 128:
            raise AuthError(
                "Password must be between 8 and 128 characters.", status_code=400
            )
        has_upper = any(c.isupper() for c in password)
        has_lower = any(c.islower() for c in password)
        has_num_or_sym = any(c.isdigit() or not c.isalnum() for c in password)
        if not (has_upper and has_lower and has_num_or_sym):
            raise AuthError(
                "Password must include uppercase, lowercase, and at least one number or symbol.",
                status_code=400,
            )

    def _issue_email_otp(self, db: Session, user: User) -> str:
        now = _utc_now()
        # Invalidate any prior unconsumed verification OTPs
        (
            db.query(EmailVerificationOTP)
            .filter(
                EmailVerificationOTP.user_id == user.id,
                EmailVerificationOTP.consumed_at.is_(None),
                EmailVerificationOTP.invalidated_at.is_(None),
            )
            .update({"invalidated_at": now}, synchronize_session=False)
        )

        otp = _generate_six_digit_otp()
        record = EmailVerificationOTP(
            user_id=user.id,
            otp_hash=self._hmac_hash(f"verify:{user.id}:{otp}"),
            attempts=0,
            max_attempts=self.settings.DITTO3D_OTP_MAX_ATTEMPTS,
            expires_at=now + timedelta(minutes=self.settings.DITTO3D_OTP_TTL_MINUTES),
            created_at=now,
        )
        db.add(record)
        return otp

    def register_user(
        self,
        db: Session,
        username: str,
        email: str,
        password: str,
        accept_terms: bool = True,
    ) -> User:
        if not accept_terms:
            raise AuthError(
                "You must accept the Terms & Conditions to create an account.",
                status_code=400,
            )

        clean_name = self.validate_username(username)
        clean_email = self.validate_email_with_domain(email)
        self.validate_password_strength(password)

        existing = db.query(User).filter(User.email == clean_email).first()
        if existing is not None:
            raise AuthError(
                "This email already has an account. Please log in.",
                status_code=409,
            )

        password_hash = self._hasher.hash(password)
        user = User(
            username=clean_name,
            email=clean_email,
            password_hash=password_hash,
            is_email_verified=False,
            is_active=True,
            session_count=0,
        )
        db.add(user)
        db.flush()

        otp = self._issue_email_otp(db, user)
        try:
            self.email_service.send_otp_email(
                recipient=clean_email,
                otp=otp,
                purpose="verify_email",
                expires_minutes=self.settings.DITTO3D_OTP_TTL_MINUTES,
            )
        except EmailDeliveryError as exc:
            db.rollback()
            raise AuthError(str(exc), status_code=503) from exc

        db.commit()
        db.refresh(user)
        logger.info("Registered pending user account id=%s", user.id)
        return user

    def resend_verification_otp(self, db: Session, email: str) -> None:
        clean_email = self.validate_email_syntax(email)
        user = db.query(User).filter(User.email == clean_email).first()
        if user is None:
            raise AuthError(
                "No pending account found for this email address.", status_code=404
            )
        if user.is_email_verified:
            raise AuthError(
                "This email address is already verified. Please log in.",
                status_code=400,
            )

        now = _utc_now()
        latest = (
            db.query(EmailVerificationOTP)
            .filter(EmailVerificationOTP.user_id == user.id)
            .order_by(EmailVerificationOTP.created_at.desc())
            .first()
        )
        if latest is not None:
            elapsed = (now - _as_utc(latest.created_at)).total_seconds()
            cooldown = self.settings.DITTO3D_OTP_RESEND_COOLDOWN_SECONDS
            if elapsed < cooldown:
                wait_sec = int(cooldown - elapsed) + 1
                raise AuthError(
                    f"Please wait {wait_sec} seconds before requesting a new code.",
                    status_code=429,
                )

        otp = self._issue_email_otp(db, user)
        try:
            self.email_service.send_otp_email(
                recipient=clean_email,
                otp=otp,
                purpose="verify_email",
                expires_minutes=self.settings.DITTO3D_OTP_TTL_MINUTES,
            )
        except EmailDeliveryError as exc:
            db.rollback()
            raise AuthError(str(exc), status_code=503) from exc

        db.commit()
        logger.info("Resent verification OTP for user id=%s", user.id)

    def verify_email_otp(self, db: Session, email: str, otp: str) -> User:
        clean_email = self.validate_email_syntax(email)
        user = db.query(User).filter(User.email == clean_email).first()
        if user is None:
            raise AuthError(
                "Invalid or expired verification code.", status_code=400
            )
        if user.is_email_verified:
            return user

        record = (
            db.query(EmailVerificationOTP)
            .filter(
                EmailVerificationOTP.user_id == user.id,
                EmailVerificationOTP.consumed_at.is_(None),
                EmailVerificationOTP.invalidated_at.is_(None),
            )
            .order_by(EmailVerificationOTP.created_at.desc())
            .first()
        )
        now = _utc_now()
        if record is None or _as_utc(record.expires_at) <= now:
            raise AuthError(
                "Your verification code has expired. Please request a new code.",
                status_code=400,
            )
        if record.attempts >= record.max_attempts:
            record.invalidated_at = now
            db.commit()
            raise AuthError(
                "Too many incorrect attempts. Please request a new verification code.",
                status_code=429,
            )

        expected = self._hmac_hash(f"verify:{user.id}:{otp.strip()}")
        if not hmac.compare_digest(expected, record.otp_hash):
            record.attempts += 1
            if record.attempts >= record.max_attempts:
                record.invalidated_at = now
            db.commit()
            remaining = max(0, record.max_attempts - record.attempts)
            if remaining == 0:
                raise AuthError(
                    "Too many incorrect attempts. Please request a new verification code.",
                    status_code=429,
                )
            raise AuthError(
                f"Incorrect verification code. {remaining} attempt(s) remaining.",
                status_code=400,
            )

        record.consumed_at = now
        user.is_email_verified = True
        db.commit()
        db.refresh(user)
        logger.info("Verified email for user id=%s", user.id)
        return user

    def login_user(
        self, db: Session, email: str, password: str, remember_me: bool = True
    ) -> tuple[User, UserSession, IssuedTokens]:
        clean_email = self.validate_email_syntax(email)
        if not password:
            raise AuthError("The email or password is incorrect.", status_code=401)

        user = db.query(User).filter(User.email == clean_email).first()
        if user is None:
            raise AuthError("The email or password is incorrect.", status_code=401)

        if not user.is_active:
            raise AuthError(
                "This account has been deactivated. Please contact support.",
                status_code=403,
            )

        try:
            self._hasher.verify(user.password_hash, password)
        except (VerifyMismatchError, InvalidHashError) as exc:
            logger.warning("Failed login attempt for user id=%s", user.id)
            raise AuthError(
                "The email or password is incorrect.", status_code=401
            ) from exc

        if not user.is_email_verified:
            raise AuthError(
                "Please verify your email address before logging in.",
                status_code=403,
            )

        if self._hasher.check_needs_rehash(user.password_hash):
            user.password_hash = self._hasher.hash(password)

        now = _utc_now()
        user.session_count += 1
        user.last_login_at = now

        raw_token = secrets.token_urlsafe(32)
        raw_csrf = secrets.token_urlsafe(24)
        ttl = (
            timedelta(days=self.settings.DITTO3D_REMEMBER_ME_DAYS)
            if remember_me
            else timedelta(hours=self.settings.DITTO3D_SESSION_TTL_HOURS)
        )
        expires_at = now + ttl
        max_age_seconds = int(ttl.total_seconds()) if remember_me else None

        session = UserSession(
            user_id=user.id,
            token_hash=_hash_token(raw_token),
            csrf_token_hash=_hash_token(raw_csrf),
            expires_at=expires_at,
            created_at=now,
            last_seen_at=now,
        )
        db.add(session)
        db.commit()
        db.refresh(user)
        db.refresh(session)

        logger.info("Successful login for user id=%s session_id=%s", user.id, session.id)
        return user, session, IssuedTokens(
            raw_session_token=raw_token,
            raw_csrf_token=raw_csrf,
            expires_at=expires_at,
            max_age_seconds=max_age_seconds,
        )

    def request_password_reset(self, db: Session, email: str) -> None:
        clean_email = self.validate_email_syntax(email)
        user = db.query(User).filter(User.email == clean_email).first()
        if user is None or not user.is_active:
            # Never reveal whether an email exists in the database
            return

        now = _utc_now()
        latest = (
            db.query(PasswordResetOTP)
            .filter(PasswordResetOTP.user_id == user.id)
            .order_by(PasswordResetOTP.created_at.desc())
            .first()
        )
        if latest is not None:
            elapsed = (now - _as_utc(latest.created_at)).total_seconds()
            cooldown = self.settings.DITTO3D_OTP_RESEND_COOLDOWN_SECONDS
            if elapsed < cooldown:
                wait_sec = int(cooldown - elapsed) + 1
                raise AuthError(
                    f"Please wait {wait_sec} seconds before requesting another reset code.",
                    status_code=429,
                )

        (
            db.query(PasswordResetOTP)
            .filter(
                PasswordResetOTP.user_id == user.id,
                PasswordResetOTP.consumed_at.is_(None),
                PasswordResetOTP.invalidated_at.is_(None),
            )
            .update({"invalidated_at": now}, synchronize_session=False)
        )

        otp = _generate_six_digit_otp()
        record = PasswordResetOTP(
            user_id=user.id,
            otp_hash=self._hmac_hash(f"reset:{user.id}:{otp}"),
            attempts=0,
            max_attempts=self.settings.DITTO3D_OTP_MAX_ATTEMPTS,
            expires_at=now + timedelta(minutes=self.settings.DITTO3D_OTP_TTL_MINUTES),
            created_at=now,
        )
        db.add(record)
        db.flush()

        try:
            self.email_service.send_otp_email(
                recipient=clean_email,
                otp=otp,
                purpose="reset_password",
                expires_minutes=self.settings.DITTO3D_OTP_TTL_MINUTES,
            )
        except EmailDeliveryError as exc:
            db.rollback()
            raise AuthError(str(exc), status_code=503) from exc

        db.commit()
        logger.info("Issued password reset OTP for user id=%s", user.id)

    def verify_password_reset_otp(self, db: Session, email: str, otp: str) -> str:
        clean_email = self.validate_email_syntax(email)
        user = db.query(User).filter(User.email == clean_email).first()
        if user is None:
            raise AuthError("Invalid or expired reset code.", status_code=400)

        record = (
            db.query(PasswordResetOTP)
            .filter(
                PasswordResetOTP.user_id == user.id,
                PasswordResetOTP.consumed_at.is_(None),
                PasswordResetOTP.invalidated_at.is_(None),
            )
            .order_by(PasswordResetOTP.created_at.desc())
            .first()
        )
        now = _utc_now()
        if record is None or _as_utc(record.expires_at) <= now:
            raise AuthError(
                "Your reset code has expired. Please request a new code.",
                status_code=400,
            )
        if record.attempts >= record.max_attempts:
            record.invalidated_at = now
            db.commit()
            raise AuthError(
                "Too many incorrect attempts. Please request a new reset code.",
                status_code=429,
            )

        expected = self._hmac_hash(f"reset:{user.id}:{otp.strip()}")
        if not hmac.compare_digest(expected, record.otp_hash):
            record.attempts += 1
            if record.attempts >= record.max_attempts:
                record.invalidated_at = now
            db.commit()
            remaining = max(0, record.max_attempts - record.attempts)
            if remaining == 0:
                raise AuthError(
                    "Too many incorrect attempts. Please request a new reset code.",
                    status_code=429,
                )
            raise AuthError(
                f"Incorrect reset code. {remaining} attempt(s) remaining.",
                status_code=400,
            )

        raw_reset_token = secrets.token_urlsafe(32)
        record.reset_token_hash = self._hmac_hash(raw_reset_token)
        record.verified_at = now
        record.reset_expires_at = now + timedelta(
            minutes=self.settings.DITTO3D_RESET_TOKEN_TTL_MINUTES
        )
        db.commit()
        return raw_reset_token

    def reset_password(
        self, db: Session, email: str, reset_token: str, new_password: str
    ) -> None:
        clean_email = self.validate_email_syntax(email)
        self.validate_password_strength(new_password)

        user = db.query(User).filter(User.email == clean_email).first()
        if user is None:
            raise AuthError("Invalid or expired password reset session.", status_code=400)

        token_hash = self._hmac_hash(reset_token)
        record = (
            db.query(PasswordResetOTP)
            .filter(
                PasswordResetOTP.user_id == user.id,
                PasswordResetOTP.reset_token_hash == token_hash,
                PasswordResetOTP.consumed_at.is_(None),
                PasswordResetOTP.invalidated_at.is_(None),
            )
            .first()
        )
        now = _utc_now()
        if (
            record is None
            or record.verified_at is None
            or record.reset_expires_at is None
            or _as_utc(record.reset_expires_at) <= now
        ):
            raise AuthError(
                "Invalid or expired password reset session. Please start over.",
                status_code=400,
            )

        user.password_hash = self._hasher.hash(new_password)
        user.is_email_verified = True
        record.consumed_at = now

        # Revoke all active sessions for this user after password change
        (
            db.query(UserSession)
            .filter(
                UserSession.user_id == user.id,
                UserSession.revoked_at.is_(None),
            )
            .update({"revoked_at": now}, synchronize_session=False)
        )
        db.commit()
        logger.info("Password reset completed and sessions revoked for user id=%s", user.id)

    def authenticate_session(
        self, db: Session, raw_session_token: Optional[str]
    ) -> AuthenticatedSession:
        if not raw_session_token:
            raise AuthError("Please log in to continue.", status_code=401)

        token_hash = _hash_token(raw_session_token)
        session = (
            db.query(UserSession)
            .filter(UserSession.token_hash == token_hash)
            .first()
        )
        if session is None:
            raise AuthError(
                "Your session has expired. Please log in again.", status_code=401
            )

        now = _utc_now()
        if session.revoked_at is not None or _as_utc(session.expires_at) <= now:
            raise AuthError(
                "Your session has expired. Please log in again.", status_code=401
            )

        user = db.query(User).filter(User.id == session.user_id).first()
        if user is None or not user.is_active:
            raise AuthError(
                "Your session has expired. Please log in again.", status_code=401
            )

        session.last_seen_at = now
        db.commit()
        return AuthenticatedSession(user=user, session=session)

    def verify_csrf(
        self,
        session: UserSession,
        cookie_csrf: Optional[str],
        header_csrf: Optional[str],
    ) -> None:
        if not cookie_csrf or not header_csrf:
            raise AuthError(
                "Security verification failed. Please refresh the page and try again.",
                status_code=403,
            )
        if not hmac.compare_digest(cookie_csrf, header_csrf):
            raise AuthError(
                "Security verification failed. Please refresh the page and try again.",
                status_code=403,
            )
        if not hmac.compare_digest(_hash_token(header_csrf), session.csrf_token_hash):
            raise AuthError(
                "Security verification failed. Please refresh the page and try again.",
                status_code=403,
            )

    def refresh_session(
        self, db: Session, session: UserSession
    ) -> IssuedTokens:
        now = _utc_now()
        raw_token = secrets.token_urlsafe(32)
        raw_csrf = secrets.token_urlsafe(24)
        ttl = timedelta(hours=self.settings.DITTO3D_SESSION_TTL_HOURS)
        expires_at = now + ttl

        session.token_hash = _hash_token(raw_token)
        session.csrf_token_hash = _hash_token(raw_csrf)
        session.expires_at = expires_at
        session.last_seen_at = now
        db.commit()
        db.refresh(session)

        return IssuedTokens(
            raw_session_token=raw_token,
            raw_csrf_token=raw_csrf,
            expires_at=expires_at,
            max_age_seconds=int(ttl.total_seconds()),
        )

    def revoke_session(self, db: Session, session: UserSession) -> None:
        session.revoked_at = _utc_now()
        db.commit()
        logger.info("Revoked session id=%s user_id=%s", session.id, session.user_id)
