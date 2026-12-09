import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Box, CheckCircle2, Cpu, HardDrive, PlusCircle, Sparkles } from "lucide-react";
import { ModelCard } from "../components/ModelCard";
import { Sidebar } from "../components/Sidebar";
import { api } from "../services/api";
import type { HealthResponse, HistoryListResponse } from "../types/api";

interface DashboardProps {
  health: HealthResponse | null;
}

export function Dashboard({ health }: DashboardProps) {
  const [history, setHistory] = useState<HistoryListResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const data = await api.getHistory();
      setHistory(data);
    } catch {
      // ignore if backend offline
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleDelete = async (jobId: string) => {
    await api.deleteHistoryItem(jobId);
    await loadHistory();
  };

  const stats = history?.stats ?? {
    total_generations: 0,
    succeeded: 0,
    failed: 0,
    active: 0,
    total_glb_mb: 0,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex gap-8">
      <Sidebar />

      <main className="flex-1 min-w-0 space-y-8">
        {/* Welcome Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Ditto3D Workspace</h1>
            <p className="mt-1 text-sm text-slate-400">
              Monitor your GPU reconstruction pipeline and manage generated 3D assets.
            </p>
          </div>
          <Link
            to="/generate"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors shrink-0"
          >
            <PlusCircle className="h-4 w-4" />
            New Generation
          </Link>
        </div>

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
              <span>Total Models</span>
              <Box className="h-4 w-4 text-indigo-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{stats.total_generations}</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
              <span>Succeeded</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{stats.succeeded}</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
              <span>Total Storage</span>
              <HardDrive className="h-4 w-4 text-sky-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{stats.total_glb_mb} MB</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
              <span>Compute Device</span>
              <Cpu className="h-4 w-4 text-amber-400" />
            </div>
            <p className="mt-2 truncate text-sm font-semibold text-white">
              {health?.cuda_available ? health.gpu_name || "CUDA GPU" : "CPU Fallback"}
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-400">
              {health?.model_checkpoint_status || "Checking checkpoint..."}
            </p>
          </div>
        </div>

        {/* Recent Models */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Recent Models</h2>
            <Link to="/history" className="text-sm text-indigo-400 hover:text-indigo-300">
              View all
            </Link>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
              Loading recent generations...
            </div>
          ) : history && history.items.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {history.items.slice(0, 6).map((item) => (
                <ModelCard key={item.job_id} item={item} onDelete={handleDelete} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-10 text-center space-y-3">
              <Sparkles className="mx-auto h-8 w-8 text-indigo-400" />
              <p className="text-sm font-medium text-white">No 3D models generated yet</p>
              <p className="text-xs text-slate-400">
                Upload a product image to run your first TripoSR reconstruction.
              </p>
              <Link
                to="/generate"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Create First Model
              </Link>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
