import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router";

import { AppShell } from "./features/shell/AppShell";
import { HomePage } from "./pages/Home";
import { HowItWorksPage } from "./pages/HowItWorks";
import { NotFoundPage } from "./pages/NotFound";
import { PlayPage } from "./pages/Play";
import { ResultsPage } from "./pages/Results";
import { ScenarioPage } from "./pages/Scenario";
import { SourcesPage } from "./pages/Sources";

/** Old Attack Lab links (/lab/inbox?case=…) open the same scenario under /play. */
function LabRedirect() {
  const { scenarioId } = useParams();
  const { search } = useLocation();
  return <Navigate to={{ pathname: `/play/${scenarioId ?? ""}`, search }} replace />;
}

/** Every screen. */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="play" element={<PlayPage />} />
        <Route path="play/:scenarioId" element={<ScenarioPage />} />
        <Route path="how" element={<HowItWorksPage />} />
        <Route path="results" element={<ResultsPage />} />
        <Route path="sources" element={<SourcesPage />} />
        <Route path="lab" element={<Navigate to="/play" replace />} />
        <Route path="lab/:scenarioId/*" element={<LabRedirect />} />
        <Route path="limits" element={<Navigate to="/play" replace />} />
        <Route path="sandbox" element={<Navigate to="/play" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
