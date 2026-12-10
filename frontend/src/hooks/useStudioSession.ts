import { useCallback, useEffect, useState } from "react";

export interface StudioUser {
  name: string;
  email: string;
  rememberMe: boolean;
  sessionMode: "local-studio";
  signedInAt: string;
}

const STORAGE_KEY = "ditto3d_studio_session";

function readStoredSession(): StudioUser | null {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudioUser;
    if (!parsed?.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function deriveDisplayName(email: string, explicitName?: string): string {
  const trimmed = explicitName?.trim();
  if (trimmed) return trimmed;
  const local = email.split("@")[0] || "Designer";
  const cleaned = local.replace(/[._-]+/g, " ").trim();
  if (!cleaned) return "Designer";
  return cleaned
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function useStudioSession() {
  const [user, setUser] = useState<StudioUser | null>(() => readStoredSession());

  useEffect(() => {
    const onStorage = () => {
      setUser(readStoredSession());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const startLocalSession = useCallback(
    (email: string, name?: string, rememberMe = true) => {
      const nextUser: StudioUser = {
        email: email.trim(),
        name: deriveDisplayName(email, name),
        rememberMe,
        sessionMode: "local-studio",
        signedInAt: new Date().toISOString(),
      };
      const serialized = JSON.stringify(nextUser);
      localStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(STORAGE_KEY);
      if (rememberMe) {
        localStorage.setItem(STORAGE_KEY, serialized);
      } else {
        sessionStorage.setItem(STORAGE_KEY, serialized);
      }
      setUser(nextUser);
      return nextUser;
    },
    []
  );

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }, []);

  return {
    user,
    isAuthenticated: Boolean(user),
    startLocalSession,
    logout,
  };
}
