"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import { MrtReportingWorkspace } from "@/components/mrt-reporting/MrtReportingWorkspace";

export default function MrtLeaderboardRoute() {
  return (
    <ProtectedRoute>
      <MrtReportingWorkspace initialView="records" />
    </ProtectedRoute>
  );
}
