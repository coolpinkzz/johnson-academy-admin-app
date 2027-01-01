"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import { MrtReportingWorkspace } from "@/components/mrt-reporting/MrtReportingWorkspace";

export default function MrtInspectionReportPage() {
  return (
    <ProtectedRoute>
      <MrtReportingWorkspace initialView="analysis" />
    </ProtectedRoute>
  );
}
