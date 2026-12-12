import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { StudioLogo } from "../components/StudioLogo";
import { ApiError, api } from "../services/api";
import type { AuthUser, RegisterResponse } from "../types/api";

interface AuthProps {
  onLogin: (
    email: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<AuthUser>;
  onRegister: (
    username: string,
    email: string,
    password: string,
    acceptTerms?: boolean
  ) => Promise<RegisterResponse>;
}

type AuthView =
  | "login"
  | "signup"
  | "verify-email"
  | "forgot-password"
  | "verify-reset-otp"
  | "reset-password";

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
  colorClass: string;
  valid: boolean;
} {
  if (!password) {
    return { score: 0, label: "", colorClass: "bg-white/10", valid: false };
  }
  const hasLen = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumOrSym = /[\d\W_]/.test(password);
  const score = [hasLen, hasUpper, hasLower, hasNumOrSym].filter(Boolean).length;

  if (score <= 1) {
    return { score, label: "Weak", colorClass: "bg-[#C76C63]", valid: false };
  }
  if (score === 2) {
    return { score, label: "Fair", colorClass: "bg-[#D9B68C]", valid: false };
  }
  if (score === 3) {
    return { score, label: "Good", colorClass: "bg-[#B2C98A]", valid: false };
  }
  return { score, label: "Strong", colorClass: "bg-[#7EA878]", valid: true };
}

export function Auth({ onLogin, onRegister }: AuthProps) {
  const navigate = useNavigate();
  const [view, setView] = useState<AuthView>("login");

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [unverifiedEmailPrompt, setUnverifiedEmailPrompt] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const activePassword =
    view === "reset-password" ? password : password;
  const strength = useMemo(
    () => evaluatePasswordStrength(activePassword),
    [activePassword]
  );

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const goToView = (next: AuthView, keepSuccess = false) => {
    if (submitting) return;
    setView(next);
    setFormError(null);
    if (!keepSuccess) setSuccessMessage(null);
    setUnverifiedEmailPrompt(false);
    setPassword("");
    setConfirmPassword("");
    setOtp("");
  };

  const handleLoginOrSignup = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setSuccessMessage(null);
    setUnverifiedEmailPrompt(false);

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = username.trim();

    if (view === "signup" && cleanName.length < 2) {
      setFormError("Please enter your full name (at least 2 characters).");
      return;
    }

    if (!EMAIL_RE.test(cleanEmail)) {
      setFormError("Please enter a valid email address.");
      return;
    }

    if (view === "signup") {
      if (!strength.valid) {
        setFormError(
          "Password must be at least 8 characters and include uppercase, lowercase, and a number or symbol."
        );
        return;
      }
      if (password !== confirmPassword) {
        setFormError("Passwords do not match.");
        return;
      }
      if (!acceptTerms) {
        setFormError("Please accept the Terms & Conditions to create an account.");
        return;
      }
    } else if (!password) {
      setFormError("Please enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      if (view === "signup") {
        const res = await onRegister(cleanName, cleanEmail, password, acceptTerms);
        setEmail(res.email);
        setCooldown(res.resend_cooldown_seconds ?? 60);
        setPassword("");
        setConfirmPassword("");
        setOtp("");
        setView("verify-email");
        setSuccessMessage(res.message);
      } else {
        await onLogin(cleanEmail, password, rememberMe);
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      if (
        view === "login" &&
        err instanceof ApiError &&
        err.status === 403 &&
        err.message.toLowerCase().includes("verify")
      ) {
        setUnverifiedEmailPrompt(true);
      }
      setFormError(
        err instanceof Error
          ? err.message
          : "We couldn't connect to the server. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyEmail = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setSuccessMessage(null);

    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setFormError("Please enter the 6-digit verification code.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.auth.verifyEmail(email.trim().toLowerCase(), cleanOtp);
      setOtp("");
      setPassword("");
      setView("login");
      setSuccessMessage(res.message);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to verify email."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (resending || cooldown > 0) return;
    setFormError(null);
    setSuccessMessage(null);
    setResending(true);
    try {
      const res = await api.auth.resendVerification(email.trim().toLowerCase());
      setCooldown(res.resend_cooldown_seconds ?? 60);
      setSuccessMessage(res.message);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to resend code."
      );
    } finally {
      setResending(false);
    }
  };

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setSuccessMessage(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setFormError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.auth.forgotPassword(cleanEmail);
      setEmail(cleanEmail);
      setCooldown(res.resend_cooldown_seconds ?? 60);
      setOtp("");
      setView("verify-reset-otp");
      setSuccessMessage(res.message);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Unable to process request."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendResetOtp = async () => {
    if (resending || cooldown > 0) return;
    setFormError(null);
    setSuccessMessage(null);
    setResending(true);
    try {
      const res = await api.auth.forgotPassword(email.trim().toLowerCase());
      setCooldown(res.resend_cooldown_seconds ?? 60);
      setSuccessMessage(res.message);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to resend reset code."
      );
    } finally {
      setResending(false);
    }
  };

  const handleVerifyResetOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setSuccessMessage(null);

    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setFormError("Please enter the 6-digit reset code.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.auth.verifyResetOtp(
        email.trim().toLowerCase(),
        cleanOtp
      );
      setResetToken(res.reset_token);
      setPassword("");
      setConfirmPassword("");
      setView("reset-password");
      setSuccessMessage(res.message);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to verify reset code."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setSuccessMessage(null);

    if (!strength.valid) {
      setFormError(
        "Password must be at least 8 characters and include uppercase, lowercase, and a number or symbol."
      );
      return;
    }
    if (password !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.auth.resetPassword(
        email.trim().toLowerCase(),
        resetToken,
        password
      );
      setResetToken("");
      setPassword("");
      setConfirmPassword("");
      setView("login");
      setSuccessMessage(res.message);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to reset password."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isAuthTabsVisible = view === "login" || view === "signup";

  return (
    <div className="min-h-screen bg-[#121110] text-[#F4F0EA] flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-6xl overflow-hidden rounded-3xl border border-white/[0.08] bg-[#191715] shadow-2xl grid lg:grid-cols-12">
        {/* Left Showcase Section */}
        <div className="relative lg:col-span-6 min-h-[300px] lg:min-h-[680px] flex flex-col justify-between p-8 sm:p-10 overflow-hidden bg-[#181512]">
          <img
            src="/studio-showcase.jpg"
            alt="Ditto3D Studio 3D furniture showcase"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#12100E]/92 via-[#12100E]/65 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#12100E]/85 via-transparent to-[#12100E]/40" />

          <div className="relative z-10">
            <StudioLogo size="lg" />
          </div>

          <div className="relative z-10 max-w-sm space-y-4 my-auto py-8">
            <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#F4F0EA] leading-[1.12]">
              Image to
              <br />
              3D Studio
            </h1>
            <p className="text-sm sm:text-base text-[#CFC8BE] leading-relaxed">
              Convert your images into detailed 3D models, view them instantly
              and download them.
            </p>
          </div>

          <div className="relative z-10 text-xs text-[#A8A298]">
            Powered by Ditto3D Reconstruction Pipeline
          </div>
        </div>

        {/* Right Form Section */}
        <div className="lg:col-span-6 flex flex-col justify-center p-7 sm:p-12 bg-[#1A1816]">
          <div className="mx-auto w-full max-w-md space-y-6">
            {isAuthTabsVisible && (
              <div className="grid grid-cols-2 rounded-xl border border-white/[0.08] bg-[#131210] p-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => goToView("login")}
                  className={`rounded-lg py-2.5 text-sm font-medium transition-all cursor-pointer ${
                    view === "login"
                      ? "bg-[#D9B68C] text-[#181614] shadow-sm"
                      : "text-[#A8A298] hover:text-[#F4F0EA]"
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => goToView("signup")}
                  className={`rounded-lg py-2.5 text-sm font-medium transition-all cursor-pointer ${
                    view === "signup"
                      ? "bg-[#D9B68C] text-[#181614] shadow-sm"
                      : "text-[#A8A298] hover:text-[#F4F0EA]"
                  }`}
                >
                  Sign Up
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              <h2 className="font-serif-display text-3xl font-semibold text-[#F4F0EA]">
                {view === "login" && "Welcome Back"}
                {view === "signup" && "Create Studio Account"}
                {view === "verify-email" && "Verify Your Email"}
                {view === "forgot-password" && "Forgot Password"}
                {view === "verify-reset-otp" && "Enter Reset Code"}
                {view === "reset-password" && "Set New Password"}
              </h2>
              <p className="text-sm text-[#A8A298]">
                {view === "login" && "Login to your Ditto3D studio workspace."}
                {view === "signup" &&
                  "Register an account to generate, organize, and export 3D models."}
                {view === "verify-email" &&
                  `Enter the 6-digit code sent to ${email || "your email"}.`}
                {view === "forgot-password" &&
                  "Enter your registered email address to receive a 6-digit reset code."}
                {view === "verify-reset-otp" &&
                  `Enter the 6-digit password reset code sent to ${email}.`}
                {view === "reset-password" &&
                  "Choose a strong new password for your Ditto3D account."}
              </p>
            </div>

            {formError && (
              <div className="rounded-xl border border-[#A85A52]/40 bg-[#8E443D]/15 px-3.5 py-3 text-xs text-[#E6A49E] space-y-2">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
                {unverifiedEmailPrompt && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setUnverifiedEmailPrompt(false);
                      setView("verify-email");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D9B68C] px-3 py-1.5 text-[11px] font-semibold text-[#181614] hover:bg-[#E2C29B] cursor-pointer"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verify Email with OTP
                  </button>
                )}
              </div>
            )}

            {successMessage && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#6F966A]/40 bg-[#4D6B49]/20 px-3.5 py-3 text-xs text-[#B2D3AC]">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* LOGIN & SIGNUP FORMS */}
            {isAuthTabsVisible && (
              <form onSubmit={handleLoginOrSignup} noValidate className="space-y-4">
                {view === "signup" && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-xs font-medium text-[#C8C0B4] mb-1.5"
                    >
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E877D]" />
                      <input
                        id="auth-name"
                        type="text"
                        value={username}
                        disabled={submitting}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Kavya Sharma"
                        className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-4 py-3 text-sm text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none transition-colors disabled:opacity-60"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-[#C8C0B4] mb-1.5"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E877D]" />
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      disabled={submitting}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="designer@ditto3d.studio"
                      className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-4 py-3 text-sm text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none transition-colors disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-[#C8C0B4] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E877D]" />
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      disabled={submitting}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-11 py-3 text-sm text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none transition-colors disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#8E877D] hover:text-[#F4F0EA] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  {view === "signup" && password.length > 0 && (
                    <div className="mt-2 space-y-1">
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`h-1 rounded-full transition-colors ${
                              strength.score >= step
                                ? strength.colorClass
                                : "bg-white/10"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] text-[#A8A298]">
                        Strength:{" "}
                        <span className="text-[#F4F0EA]">{strength.label}</span>{" "}
                        (8+ chars, upper, lower, number or symbol)
                      </p>
                    </div>
                  )}
                </div>

                {view === "signup" && (
                  <>
                    <div>
                      <label
                        htmlFor="auth-confirm-password"
                        className="block text-xs font-medium text-[#C8C0B4] mb-1.5"
                      >
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E877D]" />
                        <input
                          id="auth-confirm-password"
                          type={showConfirmPassword ? "text" : "password"}
                          value={confirmPassword}
                          disabled={submitting}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-11 py-3 text-sm text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none transition-colors disabled:opacity-60"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          aria-label={
                            showConfirmPassword
                              ? "Hide confirm password"
                              : "Show confirm password"
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#8E877D] hover:text-[#F4F0EA] cursor-pointer"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 text-xs text-[#B8B1A6] cursor-pointer select-none pt-0.5">
                      <input
                        type="checkbox"
                        checked={acceptTerms}
                        disabled={submitting}
                        onChange={(e) => setAcceptTerms(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded accent-[#D9B68C]"
                      />
                      <span>
                        I agree to the Ditto3D Terms &amp; Conditions and Privacy
                        Policy.
                      </span>
                    </label>
                  </>
                )}

                {view === "login" && (
                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <label className="inline-flex items-center gap-2 text-[#B8B1A6] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        disabled={submitting}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#D9B68C]"
                      />
                      Remember me
                    </label>
                    <button
                      type="button"
                      onClick={() => goToView("forgot-password")}
                      className="text-[#D9B68C] hover:text-[#E2C29B] transition-colors cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#D9B68C] py-3.5 text-sm font-semibold text-[#181614] hover:bg-[#E2C29B] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-sm"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {view === "login" ? "Signing In..." : "Creating Account..."}
                    </>
                  ) : view === "login" ? (
                    "Login"
                  ) : (
                    "Create Account"
                  )}
                </button>
              </form>
            )}

            {/* EMAIL VERIFICATION OTP FORM */}
            {view === "verify-email" && (
              <form onSubmit={handleVerifyEmail} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="verify-otp"
                    className="block text-xs font-medium text-[#C8C0B4] mb-1.5"
                  >
                    6-Digit Verification Code
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E877D]" />
                    <input
                      id="verify-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      disabled={submitting}
                      onChange={(e) =>
                        setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="123456"
                      className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-4 py-3 text-center text-lg font-mono tracking-[0.4em] text-[#F4F0EA] placeholder:text-[#6B655D] placeholder:tracking-normal focus:border-[#D9B68C]/60 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#D9B68C] py-3.5 text-sm font-semibold text-[#181614] hover:bg-[#E2C29B] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    "Verify Email"
                  )}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    disabled={resending || cooldown > 0}
                    onClick={handleResendVerification}
                    className="text-[#D9B68C] hover:text-[#E2C29B] disabled:text-[#78726A] cursor-pointer disabled:cursor-not-allowed"
                  >
                    {resending
                      ? "Sending..."
                      : cooldown > 0
                      ? `Resend code in ${cooldown}s`
                      : "Resend OTP"}
                  </button>
                  <button
                    type="button"
                    onClick={() => goToView("login")}
                    className="inline-flex items-center gap-1 text-[#A8A298] hover:text-[#F4F0EA] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Login
                  </button>
                </div>
              </form>
            )}

            {/* FORGOT PASSWORD STEP 1: EMAIL */}
            {view === "forgot-password" && (
              <form onSubmit={handleForgotPassword} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="forgot-email"
                    className="block text-xs font-medium text-[#C8C0B4] mb-1.5"
                  >
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E877D]" />
                    <input
                      id="forgot-email"
                      type="email"
                      value={email}
                      disabled={submitting}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="designer@ditto3d.studio"
                      className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-4 py-3 text-sm text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#D9B68C] py-3.5 text-sm font-semibold text-[#181614] hover:bg-[#E2C29B] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending Reset Code...
                    </>
                  ) : (
                    "Send Reset Code"
                  )}
                </button>

                <div className="text-center text-xs">
                  <button
                    type="button"
                    onClick={() => goToView("login")}
                    className="inline-flex items-center gap-1 text-[#A8A298] hover:text-[#F4F0EA] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Login
                  </button>
                </div>
              </form>
            )}

            {/* FORGOT PASSWORD STEP 2: VERIFY RESET OTP */}
            {view === "verify-reset-otp" && (
              <form onSubmit={handleVerifyResetOtp} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="reset-otp"
                    className="block text-xs font-medium text-[#C8C0B4] mb-1.5"
                  >
                    6-Digit Reset Code
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E877D]" />
                    <input
                      id="reset-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      disabled={submitting}
                      onChange={(e) =>
                        setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="123456"
                      className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-4 py-3 text-center text-lg font-mono tracking-[0.4em] text-[#F4F0EA] placeholder:text-[#6B655D] placeholder:tracking-normal focus:border-[#D9B68C]/60 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#D9B68C] py-3.5 text-sm font-semibold text-[#181614] hover:bg-[#E2C29B] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Verifying Code...
                    </>
                  ) : (
                    "Verify Reset Code"
                  )}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    disabled={resending || cooldown > 0}
                    onClick={handleResendResetOtp}
                    className="text-[#D9B68C] hover:text-[#E2C29B] disabled:text-[#78726A] cursor-pointer disabled:cursor-not-allowed"
                  >
                    {resending
                      ? "Sending..."
                      : cooldown > 0
                      ? `Resend code in ${cooldown}s`
                      : "Resend Reset Code"}
                  </button>
                  <button
                    type="button"
                    onClick={() => goToView("login")}
                    className="inline-flex items-center gap-1 text-[#A8A298] hover:text-[#F4F0EA] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Login
                  </button>
                </div>
              </form>
            )}

            {/* FORGOT PASSWORD STEP 3: NEW PASSWORD */}
            {view === "reset-password" && (
              <form onSubmit={handleResetPassword} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="new-password"
                    className="block text-xs font-medium text-[#C8C0B4] mb-1.5"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E877D]" />
                    <input
                      id="new-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      disabled={submitting}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-11 py-3 text-sm text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#8E877D] hover:text-[#F4F0EA] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {password.length > 0 && (
                    <div className="mt-2 space-y-1">
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`h-1 rounded-full transition-colors ${
                              strength.score >= step
                                ? strength.colorClass
                                : "bg-white/10"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] text-[#A8A298]">
                        Strength:{" "}
                        <span className="text-[#F4F0EA]">{strength.label}</span>
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="confirm-new-password"
                    className="block text-xs font-medium text-[#C8C0B4] mb-1.5"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E877D]" />
                    <input
                      id="confirm-new-password"
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      disabled={submitting}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-11 py-3 text-sm text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#8E877D] hover:text-[#F4F0EA] cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#D9B68C] py-3.5 text-sm font-semibold text-[#181614] hover:bg-[#E2C29B] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Resetting Password...
                    </>
                  ) : (
                    "Reset Password"
                  )}
                </button>
              </form>
            )}

            {isAuthTabsVisible && (
              <p className="text-center text-xs text-[#8E877D]">
                {view === "login" ? (
                  <>
                    Don&apos;t have an account?{" "}
                    <button
                      type="button"
                      onClick={() => goToView("signup")}
                      className="font-medium text-[#D9B68C] hover:text-[#E2C29B] cursor-pointer"
                    >
                      Sign up
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => goToView("login")}
                      className="font-medium text-[#D9B68C] hover:text-[#E2C29B] cursor-pointer"
                    >
                      Login
                    </button>
                  </>
                )}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
