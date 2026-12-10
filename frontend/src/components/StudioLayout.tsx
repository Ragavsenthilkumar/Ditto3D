import { useState, type ReactNode } from "react";
import { Bell, Menu } from "lucide-react";
import { Link } from "react-router-dom";
import type { HealthResponse } from "../types/api";
import type { StudioUser } from "../hooks/useStudioSession";
import { Sidebar } from "./Sidebar";

interface StudioLayoutProps {
  children: ReactNode;
  headerLeft?: ReactNode;
  user: StudioUser | null;
  health: HealthResponse | null;
  healthError?: string | null;
  onLogout: () => void;
}

export function StudioLayout({
  children,
  headerLeft,
  user,
  health,
  healthError,
  onLogout,
}: StudioLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showStatusPopover, setShowStatusPopover] = useState(false);

  const initial = (user?.name || user?.email || "D").charAt(0).toUpperCase();
  const isOnline = Boolean(health && !healthError);

  return (
    <div className="min-h-screen bg-[#121110] text-[#F4F0EA] flex">
      <Sidebar
        onLogout={onLogout}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col bg-[#141312]">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-white/[0.06] bg-[#141312]/90 backdrop-blur-md px-5 sm:px-8 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-[#1C1A18] text-[#D8D1C7] hover:bg-[#24211E]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">{headerLeft}</div>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative">
            <button
              type="button"
              onClick={() => setShowStatusPopover((v) => !v)}
              title="Backend & TripoSR Status"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-[#1C1A18] text-[#B8B1A6] hover:text-[#F4F0EA] hover:border-white/[0.15] transition-colors cursor-pointer"
            >
              <Bell className="h-4 w-4" strokeWidth={1.8} />
              <span
                className={`absolute top-2 right-2 h-2 w-2 rounded-full ${
                  isOnline ? "bg-[#7EA878]" : "bg-[#D9B68C]"
                }`}
              />
            </button>

            {showStatusPopover && (
              <div className="absolute right-0 top-12 w-72 rounded-2xl border border-white/[0.09] bg-[#1C1A18] p-4 shadow-2xl z-50 text-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#F4F0EA]">
                    TripoSR Engine Status
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      isOnline
                        ? "bg-[#4D6B49]/25 text-[#B2D3AC]"
                        : "bg-[#8E443D]/25 text-[#E6A49E]"
                    }`}
                  >
                    {isOnline ? "Connected" : "Offline"}
                  </span>
                </div>
                {health ? (
                  <div className="space-y-1 text-[#A8A298]">
                    <p>
                      Compute:{" "}
                      <span className="text-[#F4F0EA]">
                        {health.cuda_available
                          ? health.gpu_name || "CUDA GPU"
                          : "CPU Fallback"}
                      </span>
                    </p>
                    <p>
                      Checkpoint:{" "}
                      <span className="text-[#F4F0EA]">
                        {health.model_checkpoint_status}
                      </span>
                    </p>
                  </div>
                ) : (
                  <p className="text-[#A8A298]">
                    {healthError || "Unable to reach backend API at /api/health."}
                  </p>
                )}
              </div>
            )}

            <Link
              to="/profile"
              title={user?.name || "Studio Profile"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#D9B68C] text-sm font-semibold text-[#181614] hover:bg-[#E2C29B] transition-colors"
            >
              {initial}
            </Link>
          </div>
        </header>

        <main className="flex-1 px-5 sm:px-8 py-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
