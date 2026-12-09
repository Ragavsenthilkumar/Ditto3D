import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PlusCircle, Sparkles } from "lucide-react";
import { ModelCard } from "../components/ModelCard";
import { Sidebar } from "../components/Sidebar";
import { api } from "../services/api";
import type { HistoryItem } from "../types/api";

export function History() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getHistory();
      setItems(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load history");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleDelete = async (jobId: string) => {
    await api.deleteHistoryItem(jobId);
    await load();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex gap-8">
      <Sidebar />

      <main className="flex-1 min-w-0 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Model History</h1>
            <p className="mt-1 text-sm text-slate-400">
              Browse, inspect in 3D, download, or remove your previously generated models.
            </p>
          </div>
          <Link
            to="/generate"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
          >
            <PlusCircle className="h-4 w-4" />
            New Generation
          </Link>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-12 text-center text-sm text-slate-400">
            Loading model history...
          </div>
        ) : items.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <ModelCard key={item.job_id} item={item} onDelete={handleDelete} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-12 text-center space-y-3">
            <Sparkles className="mx-auto h-8 w-8 text-indigo-400" />
            <p className="text-sm font-medium text-white">No generation history yet</p>
            <p className="text-xs text-slate-400">
              Generated 3D models will appear here automatically.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
