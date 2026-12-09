import type {
  BatchGenerationResponse,
  GenerationJobResponse,
  GenerationOptions,
  HealthResponse,
  HistoryListResponse,
  UploadResponse,
} from "../types/api";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        message = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  resolveUrl(path: string | null | undefined): string {
    if (!path) return "";
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    return `${API_BASE}${path}`;
  },

  async getHealth(): Promise<HealthResponse> {
    const res = await fetch(`${API_BASE}/api/health`);
    return handleJson<HealthResponse>(res);
  },

  async uploadImage(file: File): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${API_BASE}/api/upload`, {
      method: "POST",
      body: formData,
    });
    return handleJson<UploadResponse>(res);
  },

  async startGeneration(
    uploadId: string,
    options: GenerationOptions
  ): Promise<GenerationJobResponse> {
    const res = await fetch(`${API_BASE}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        upload_id: uploadId,
        ...options,
      }),
    });
    return handleJson<GenerationJobResponse>(res);
  },

  async getJobStatus(jobId: string): Promise<GenerationJobResponse> {
    const res = await fetch(`${API_BASE}/api/generate/${jobId}/status`);
    return handleJson<GenerationJobResponse>(res);
  },

  async getJobResult(jobId: string): Promise<GenerationJobResponse> {
    const res = await fetch(`${API_BASE}/api/generate/${jobId}/result`);
    return handleJson<GenerationJobResponse>(res);
  },

  async startBatchGeneration(
    uploadIds: string[],
    options: Omit<GenerationOptions, "model_name">
  ): Promise<BatchGenerationResponse> {
    const res = await fetch(`${API_BASE}/api/generate/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        upload_ids: uploadIds,
        ...options,
      }),
    });
    return handleJson<BatchGenerationResponse>(res);
  },

  async getBatchStatus(batchId: string): Promise<BatchGenerationResponse> {
    const res = await fetch(`${API_BASE}/api/generate/batch/${batchId}/status`);
    return handleJson<BatchGenerationResponse>(res);
  },

  async getHistory(): Promise<HistoryListResponse> {
    const res = await fetch(`${API_BASE}/api/history`);
    return handleJson<HistoryListResponse>(res);
  },

  async deleteHistoryItem(jobId: string): Promise<{ deleted: boolean; job_id: string }> {
    const res = await fetch(`${API_BASE}/api/history/${jobId}`, {
      method: "DELETE",
    });
    return handleJson<{ deleted: boolean; job_id: string }>(res);
  },
};
