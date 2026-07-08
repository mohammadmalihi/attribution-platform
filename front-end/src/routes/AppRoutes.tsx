import { Route, Routes } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import { LoginPage } from "@/pages/Login";
import { LandingPage } from "@/pages/Landing";
import { OverviewPage } from "@/pages/Overview";
import { AttributionPage } from "@/pages/Attribution";
import { RetentionPage } from "@/pages/Retention";
import { FunnelPage } from "@/pages/Funnel";
import { AppsPage } from "@/pages/Apps";
import { TrackingLinksPage } from "@/pages/TrackingLinks";
import { ApiKeysPage } from "@/pages/ApiKeys";
import { NotFoundPage } from "@/pages/NotFound";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/landing" element={<LandingPage />} />
      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
          
        }
       >
        <Route path="/" element={<OverviewPage />} />
        <Route path="/attribution" element={<AttributionPage />} />
        <Route path="/retention" element={<RetentionPage />} />
        <Route path="/funnel" element={<FunnelPage />} />
        <Route path="/apps" element={<AppsPage />} />
        <Route path="/links" element={<TrackingLinksPage />} />
        <Route path="/keys" element={<ApiKeysPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
