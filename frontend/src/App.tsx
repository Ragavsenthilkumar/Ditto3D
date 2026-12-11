import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { StudioLayout } from "./components/StudioLayout";
import { useHealth } from "./hooks/useHealth";
import { useStudioSession } from "./hooks/useStudioSession";
import { About } from "./pages/About";
import { Auth } from "./pages/Auth";
import { Dashboard } from "./pages/Dashboard";
import { Generate } from "./pages/Generate";
import { History } from "./pages/History";
import { Profile } from "./pages/Profile";
import { Results } from "./pages/Results";
import { Viewer } from "./pages/Viewer";

function SessionLoader() {
  return (
    <div className="min-h-screen bg-[#121110] text-[#F4F0EA] flex flex-col items-center justify-center gap-3">
      <Loader2 className="h-8 w-8 animate-spin text-[#D9B68C]" />
      <p className="text-sm text-[#A8A298]">Restoring your studio session...</p>
    </div>
  );
}

export function App() {
  const { health, error } = useHealth();
  const { user, loading, isAuthenticated, login, register, logout } =
    useStudioSession();

  const wrapStudio = (
    element: JSX.Element,
    headerLeft?: JSX.Element
  ) => {
    if (loading) {
      return <SessionLoader />;
    }
    if (!isAuthenticated) {
      return <Navigate to="/login" replace />;
    }
    return (
      <StudioLayout
        user={user}
        health={health}
        healthError={error}
        onLogout={logout}
        headerLeft={headerLeft}
      >
        {element}
      </StudioLayout>
    );
  };

  const greetingHeader = (
    <div>
      <h2 className="font-serif-display text-xl sm:text-2xl font-semibold text-[#F4F0EA] truncate">
        Hello, {user?.username || "Designer"}
      </h2>
      <p className="text-xs text-[#A8A298] hidden sm:block">
        Ready to create your next 3D model?
      </p>
    </div>
  );

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            loading ? (
              <SessionLoader />
            ) : isAuthenticated ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <Auth onLogin={login} onRegister={register} />
            )
          }
        />

        <Route
          path="/"
          element={
            loading ? (
              <SessionLoader />
            ) : (
              <Navigate to={isAuthenticated ? "/dashboard" : "/login"} replace />
            )
          }
        />

        <Route
          path="/dashboard"
          element={wrapStudio(<Dashboard health={health} />, greetingHeader)}
        />

        <Route
          path="/generate"
          element={wrapStudio(<Generate />)}
        />

        <Route
          path="/history"
          element={wrapStudio(<History />)}
        />

        <Route
          path="/results/:jobId"
          element={wrapStudio(<Results />)}
        />

        <Route
          path="/viewer"
          element={wrapStudio(<Viewer />)}
        />

        <Route
          path="/profile"
          element={wrapStudio(
            <Profile user={user} health={health} onLogout={logout} />
          )}
        />

        <Route
          path="/about"
          element={wrapStudio(<About />)}
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
