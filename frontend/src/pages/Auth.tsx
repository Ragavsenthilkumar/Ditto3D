import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  Lock,
  Mail,
  User,
} from "lucide-react";
import { StudioLogo } from "../components/StudioLogo";

interface AuthProps {
  onStartLocalSession: (email: string, name?: string, rememberMe?: boolean) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Auth({ onStartLocalSession }: AuthProps) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [authReadyForLocalSession, setAuthReadyForLocalSession] = useState(false);

  const switchTab = (next: "login" | "signup") => {
    setTab(next);
    setFormError(null);
    setInfoMessage(null);
    setAuthReadyForLocalSession(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setInfoMessage(null);

    if (tab === "signup" && name.trim().length < 2) {
      setFormError("Please enter your full name (at least 2 characters).");
      return;
    }

    if (!EMAIL_RE.test(email.trim())) {
      setFormError("Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      setFormError("Password must be at least 6 characters.");
      return;
    }

    // The current Ditto3D FastAPI backend does not expose /api/auth/login or /api/auth/register.
    // Rather than faking a backend authentication response, we inform the user and allow entering a local studio session.
    setAuthReadyForLocalSession(true);
    setInfoMessage(
      "Backend authentication endpoints (/api/auth/login, /api/auth/register) are not implemented on the Ditto3D server yet. Your form passed validation—continue into a local studio session below."
    );
  };

  const handleEnterStudio = () => {
    const cleanEmail = email.trim() || "designer@ditto3d.studio";
    onStartLocalSession(cleanEmail, name.trim() || undefined, rememberMe);
    navigate("/dashboard");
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
                  : "Set up your profile to organize and export 3D models."}
              </p>
            </div>

            {formError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#A85A52]/40 bg-[#8E443D]/15 px-3.5 py-3 text-xs text-[#E6A49E]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {infoMessage && (
              <div className="rounded-xl border border-[#D9B68C]/30 bg-[#D9B68C]/10 px-4 py-3 text-xs text-[#E8D5BD] space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#D9B68C]" />
                  <span>{infoMessage}</span>
                </div>
                {authReadyForLocalSession && (
                  <button
                    type="button"
                    onClick={handleEnterStudio}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#D9B68C] px-4 py-2 text-xs font-semibold text-[#181614] hover:bg-[#E2C29B] transition-colors cursor-pointer"
                  >
                    Continue to Studio (Local Session)
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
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
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Kavya Sharma"
                      className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-4 py-3 text-sm text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none transition-colors"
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
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="designer@ditto3d.studio"
                    className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-4 py-3 text-sm text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none transition-colors"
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
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-11 py-3 text-sm text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none transition-colors"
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
              </div>

              <div className="flex items-center justify-between text-xs pt-0.5">
                <label className="inline-flex items-center gap-2 text-[#B8B1A6] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-white/20 bg-[#141311] accent-[#D9B68C]"
                  />
                  Remember me
                </label>

                {tab === "login" && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setAuthReadyForLocalSession(false);
                      setInfoMessage(
                        "Password reset requires backend authentication APIs (/api/auth/forgot-password), which are not yet implemented in the Ditto3D backend."
                      );
                    }}
                    className="text-[#D9B68C] hover:text-[#E2C29B] transition-colors cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D9B68C] px-5 py-3 text-sm font-semibold text-[#181614] hover:bg-[#E2C29B] transition-colors cursor-pointer"
              >
                {tab === "login" ? "Login" : "Sign Up"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="pt-2 border-t border-white/[0.06] flex flex-col items-center gap-3 text-xs text-[#A8A298]">
              <p>
                {tab === "login"
                  ? "Don't have an account?"
                  : "Already have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => switchTab(tab === "login" ? "signup" : "login")}
                  className="font-medium text-[#D9B68C] hover:text-[#E2C29B] cursor-pointer"
                >
                  {tab === "login" ? "Sign Up" : "Login"}
                </button>
              </p>

              <button
                type="button"
                onClick={handleEnterStudio}
                className="text-[#8E877D] hover:text-[#D9B68C] underline underline-offset-4 transition-colors cursor-pointer"
              >
                Skip to Studio Workspace (No Backend Auth)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
