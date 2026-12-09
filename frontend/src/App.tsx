import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { useHealth } from "./hooks/useHealth";
import { About } from "./pages/About";
import { Dashboard } from "./pages/Dashboard";
import { Generate } from "./pages/Generate";
import { History } from "./pages/History";
import { Home } from "./pages/Home";
import { Results } from "./pages/Results";

export function App() {
  const { health, error } = useHealth();

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <Navbar health={health} healthError={error} />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Dashboard health={health} />} />
          <Route path="/generate" element={<Generate />} />
          <Route path="/results/:jobId" element={<Results />} />
          <Route path="/history" element={<History />} />
          <Route path="/about" element={<About />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;
