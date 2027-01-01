"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import { MrtReportingWorkspace } from "@/components/mrt-reporting/MrtReportingWorkspace";

export default function MrtReportingPage() {
  return (
    <ProtectedRoute>
      <MrtReportingWorkspace />
    </ProtectedRoute>
  );
}
