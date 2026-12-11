import { useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  Mail,
  User,
} from "lucide-react";
import { StudioLogo } from "../components/StudioLogo";
import type { AuthUser, RegisterResponse } from "../types/api";

interface AuthProps {
  onLogin: (email: string, password: string) => Promise<AuthUser>;
  onRegister: (
    username: string,
    email: string,
    password: string
  ) => Promise<RegisterResponse>;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const switchTab = (next: "login" | "signup") => {
    if (submitting) return;
    setTab(next);
    setFormError(null);
    setSuccessMessage(null);
    setInfoMessage(null);
    setPassword("");
    setConfirmPassword("");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setSuccessMessage(null);
    setInfoMessage(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = username.trim();

    if (tab === "signup" && cleanName.length < 2) {
      setFormError("Please enter your full name (at least 2 characters).");
      return;
    }

    if (!EMAIL_RE.test(cleanEmail)) {
      setFormError("Please enter a valid email address.");
      return;
    }

    if (tab === "signup") {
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
    } else if (!password) {
      setFormError("Please enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      if (tab === "signup") {
        await onRegister(cleanName, cleanEmail, password);
        setTab("login");
        setPassword("");
        setConfirmPassword("");
        setSuccessMessage(
          "Account created successfully. Please log in with your email and password."
        );
      } else {
        await onLogin(cleanEmail, password);
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "We couldn't connect to the server. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#121110] text-[#F4F0EA] flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-6xl overflow-hidden rounded-3xl border border-white/[0.08] bg-[#191715] shadow-2xl grid lg:grid-cols-12">
        {/* Left Showcase Section */}
        <div className="relative lg:col-span-6 min-h-[340px] lg:min-h-[660px] flex flex-col justify-between p-8 sm:p-10 overflow-hidden bg-[#181512]">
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
          <div className="mx-auto w-full max-w-md space-y-7">
            {/* Tabs */}
            <div className="grid grid-cols-2 rounded-xl border border-white/[0.08] bg-[#131210] p-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => switchTab("login")}
                className={`rounded-lg py-2.5 text-sm font-medium transition-all cursor-pointer ${
                  tab === "login"
                    ? "bg-[#D9B68C] text-[#181614] shadow-sm"
                    : "text-[#A8A298] hover:text-[#F4F0EA]"
                }`}
              >
                Login
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => switchTab("signup")}
                className={`rounded-lg py-2.5 text-sm font-medium transition-all cursor-pointer ${
                  tab === "signup"
                    ? "bg-[#D9B68C] text-[#181614] shadow-sm"
                    : "text-[#A8A298] hover:text-[#F4F0EA]"
                }`}
              >
                Sign Up
              </button>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-serif-display text-3xl font-semibold text-[#F4F0EA]">
                {tab === "login" ? "Welcome Back" : "Create Studio Account"}
              </h2>
              <p className="text-sm text-[#A8A298]">
                {tab === "login"
                  ? "Login to your Ditto3D studio workspace."
                  : "Register an account to generate, organize, and export 3D models."}
              </p>
            </div>

            {formError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#A85A52]/40 bg-[#8E443D]/15 px-3.5 py-3 text-xs text-[#E6A49E]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {successMessage && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#6F966A]/40 bg-[#4D6B49]/20 px-3.5 py-3 text-xs text-[#B2D3AC]">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{successMessage}</span>
              </div>
            )}

            {infoMessage && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#D9B68C]/30 bg-[#D9B68C]/10 px-4 py-3 text-xs text-[#E8D5BD]">
                <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#D9B68C]" />
                <span>{infoMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {tab === "signup" && (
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

                {tab === "signup" && password.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1 rounded-full transition-colors ${
                            strength.score >= step ? strength.colorClass : "bg-white/10"
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-[#A8A298]">
                      Strength: <span className="text-[#F4F0EA]">{strength.label}</span> (8+ chars, upper, lower, number or symbol)
                    </p>
                  </div>
                )}
              </div>

              {tab === "signup" && (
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
                        showConfirmPassword ? "Hide confirm password" : "Show confirm password"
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
              )}

              {tab === "login" && (
                <div className="flex items-center justify-end text-xs pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setInfoMessage(
                        "Password recovery email is not configured on this server yet. Please contact your administrator if you need help."
                      )
                    }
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
                    {tab === "login" ? "Signing In..." : "Creating Account..."}
                  </>
                ) : tab === "login" ? (
                  "Login"
                ) : (
                  "Create Account"
                )}
              </button>
            </form>

            <p className="text-center text-xs text-[#8E877D]">
              {tab === "login" ? (
                <>
                  Don&apos;t have an account?{" "}
                  <button
                    type="button"
                    onClick={() => switchTab("signup")}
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
                    onClick={() => switchTab("login")}
                    className="font-medium text-[#D9B68C] hover:text-[#E2C29B] cursor-pointer"
                  >
                    Login
                  </button>
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
