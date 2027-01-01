"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import { AttendanceTrackingDashboard } from "@/components/attendance/AttendanceTrackingDashboard";

export default function AttendanceTrackingPage() {
  return (
    <ProtectedRoute enforceRoleAccess>
      <AttendanceTrackingDashboard />
    </ProtectedRoute>
  );
}
