
import { Box, Home, Layers, LogOut, PlusSquare, User } from "lucide-react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { StudioLogo } from "./StudioLogo";

interface SidebarProps {
  onLogout?: () => Promise<void> | void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const navItems = [
  { to: "/dashboard", label: "Home", icon: Home },
  { to: "/generate", label: "Create 3D", icon: PlusSquare },
  { to: "/history", label: "My Models", icon: Layers },
  { to: "/viewer", label: "3D Viewer", icon: Box },
  { to: "/profile", label: "Profile", icon: User },
];

export function Sidebar({ onLogout, mobileOpen = false, onCloseMobile }: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    onCloseMobile?.();
    if (onLogout) {
      await onLogout();
    }
    navigate("/login", { replace: true });
  };

  const isItemActive = (to: string) => {
    if (to === "/history" && location.pathname.startsWith("/results/")) {
      return true;
    }
    return location.pathname === to;
  };

  const content = (
    <div className="flex h-full flex-col justify-between bg-[#161513] px-4 py-6 border-r border-white/[0.07]">
      <div className="space-y-8">
        <div className="px-2">
          <NavLink to="/dashboard" onClick={onCloseMobile}>
            <StudioLogo />
          </NavLink>
        </div>

        <nav className="space-y-1.5" aria-label="Studio navigation">
          {navItems.map(({ to, label, icon: Icon }) => {
            const active = isItemActive(to);
            return (
              <NavLink
                key={to}
                to={to}
                onClick={onCloseMobile}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${active
                  ? "bg-[#D9B68C] text-[#181614] shadow-sm"
                  : "text-[#B8B1A6] hover:bg-[#22201D] hover:text-[#F4F0EA]"
                  }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? "text-[#181614]" : "text-[#8E877D]"}`}
                  strokeWidth={1.9}
                />
                {label}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-white/[0.06]">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#B8B1A6] hover:bg-[#22201D] hover:text-[#F4F0EA] transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 text-[#8E877D]" strokeWidth={1.9} />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">{content}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
