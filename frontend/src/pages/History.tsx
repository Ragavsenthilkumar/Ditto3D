import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Layers, PlusSquare } from "lucide-react";
import { ModelCard } from "../components/ModelCard";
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
      setError(err instanceof Error ? err.message : "Failed to load models");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleDelete = async (jobId: string) => {
    try {
      await api.deleteHistoryItem(jobId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete model");
    }
  };

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold text-[#F4F0EA]">
            My Models
          </h1>
          <p className="mt-1 text-sm text-[#A8A298]">
            Inspect, download, or manage your generated 3D GLB assets.
          </p>
        </div>
        <Link
          to="/generate"
          className="inline-flex items-center gap-2 rounded-full bg-[#D9B68C] px-5 py-2.5 text-sm font-semibold text-[#181614] hover:bg-[#E2C29B] transition-colors"
        >
          <PlusSquare className="h-4 w-4" />
          Create 3D
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-[#A85A52]/40 bg-[#8E443D]/15 px-4 py-3 text-sm text-[#E6A49E]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] p-12 text-center text-sm text-[#A8A298]">
          Loading your 3D models...
        </div>
      ) : items.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ModelCard
              key={item.job_id}
              item={item}
              onDelete={handleDelete}
              onDownloadError={setError}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#191715] p-12 text-center space-y-3">
          <Layers className="mx-auto h-8 w-8 text-[#D9B68C]" strokeWidth={1.6} />
          <p className="text-sm font-medium text-[#F4F0EA]">No models yet</p>
          <p className="text-xs text-[#A8A298]">
            Generated 3D models will appear here automatically.
          </p>
          <Link
            to="/generate"
            className="inline-flex items-center gap-2 rounded-full bg-[#D9B68C] px-5 py-2.5 text-xs font-semibold text-[#181614] hover:bg-[#E2C29B] transition-colors"
          >
            Create First Model
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}
