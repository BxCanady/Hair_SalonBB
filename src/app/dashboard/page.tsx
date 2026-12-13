import { Suspense } from "react";
import Dashboard from "@/components/Dashboard";

export const metadata = { title: "Owner dashboard · Hair_SalonBB" };

export default function DashboardPage() {
  return (
    <div className="admin-dashboard-shell">
      <Suspense fallback={<p className="dashboard-loading"><span className="dashboard-spinner" />Loading dashboard…</p>}>
        <Dashboard />
      </Suspense>
    </div>
  );
}
