import { Cpu, HardDrive, Info, LogOut, Mail, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { StudioUser } from "../hooks/useStudioSession";
import type { HealthResponse } from "../types/api";

interface ProfileProps {
  user: StudioUser | null;
  health: HealthResponse | null;
  onLogout: () => Promise<void> | void;
}

export function Profile({ user, health, onLogout }: ProfileProps) {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await onLogout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-serif-display text-3xl font-semibold text-[#F4F0EA]">
          Studio Profile
        </h1>
        <p className="mt-1 text-sm text-[#A8A298]">
          Manage your local studio session and inspect Ditto3D backend capabilities.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#D9B68C] text-xl font-semibold text-[#181614]">
              {(user?.username || "D").charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#F4F0EA]">
                {user?.username || "Studio User"}
              </h2>
              <p className="text-xs text-[#A8A298] flex items-center gap-1.5 mt-0.5">
                <Mail className="h-3.5 w-3.5" />
                {user?.email || "—"}
              </p>
              <span
                className={`mt-1.5 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  user?.is_email_verified
                    ? "bg-[#4D6B49]/25 text-[#B2D3AC]"
                    : "bg-[#8E443D]/25 text-[#E6A49E]"
                }`}
              >
                {user?.is_email_verified ? "Email Verified" : "Email Unverified"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#24211E] px-4 py-2.5 text-sm font-medium text-[#F4F0EA] hover:bg-[#2E2A26] transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4 text-[#D9B68C]" />
            <span>Logout</span>
          </button>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#D9B68C]" />
            <h2 className="text-base font-semibold text-[#F4F0EA]">
              Ditto3D Engine Environment
            </h2>
          </div>

          {health ? (
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                <span className="text-[#A8A298]">Compute Device</span>
                <span className="font-medium text-[#F4F0EA]">
                  {health.cuda_available ? health.gpu_name || "CUDA GPU" : "CPU"}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                <span className="text-[#A8A298]">Checkpoint Status</span>
                <span className="font-medium text-[#B2D3AC]">
                  {health.model_checkpoint_status}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                <span className="text-[#A8A298]">PyTorch</span>
                <span className="font-medium text-[#F4F0EA]">
                  {health.torch_version || (health.torch_installed ? "Installed" : "Missing")}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[#A8A298]">Background Removal (rembg)</span>
                <span className="font-medium text-[#F4F0EA]">
                  {health.rembg_available ? "Available" : "Unavailable"}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-white/[0.07] bg-[#141311] p-4 text-xs text-[#A8A298] flex items-center gap-2.5">
              <Info className="h-4 w-4 text-[#D9B68C] shrink-0" />
              Backend health endpoint (/api/health) is currently unreachable.
            </div>
          )}

          <div className="pt-2 flex items-center gap-2 text-xs text-[#78726A]">
            <HardDrive className="h-3.5 w-3.5" />
            <span>Models are stored locally by the FastAPI backend in /storage.</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#78726A]">
            <User className="h-3.5 w-3.5" />
            <span>
              Registered:{" "}
              {user?.created_at
                ? new Date(user.created_at).toLocaleDateString()
                : "—"}
              {user?.last_login_at
                ? ` • Last login: ${new Date(user.last_login_at).toLocaleString()}`
                : ""}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
