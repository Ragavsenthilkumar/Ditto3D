import { Link, useLocation } from "react-router-dom";
import { History, Info, LayoutDashboard, Sparkles } from "lucide-react";

const items = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/generate", label: "Generate 3D", icon: Sparkles },
  { to: "/history", label: "Model History", icon: History },
  { to: "/about", label: "About Ditto3D", icon: Info },
];

export function Sidebar() {
  const { pathname } = useLocation();

  return (
    <aside className="hidden lg:block w-56 shrink-0">
      <div className="sticky top-24 space-y-1 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-3">
        <p className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Workspace
        </p>
        {items.map(({ to, label, icon: Icon }) => {
          const active = pathname === to || pathname.startsWith(to + "/");
          return (
            <Link
              key={to}
              to={to}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-indigo-600/20 text-indigo-300 border border-indigo-500/30"
                  : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </div>
    </aside>
  );
}
