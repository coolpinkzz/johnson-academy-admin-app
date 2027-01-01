import { client } from "./api-client";
import { AuthService } from "./auth";
import type {
  AttendanceTrackingDashboard,
  AttendanceTrackingQuery,
} from "@/types/attendance";

function toQuery(params: AttendanceTrackingQuery): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) search.set(key, value);
  });
  return search.toString();
}

const authHeaders = () => ({
  Authorization: `Bearer ${AuthService.getAccessToken()}`,
});

export const getAttendanceTrackingDashboard = async (
  params: AttendanceTrackingQuery,
): Promise<AttendanceTrackingDashboard> => {
  const response = await client(`/attendance-tracking?${toQuery(params)}`, {
    method: "GET",
    headers: authHeaders(),
  });
  return response as unknown as AttendanceTrackingDashboard;
};

export const updateAttendanceTrackingGracePeriod = async (
  gracePeriodMinutes: number,
): Promise<{ gracePeriodMinutes: number }> => {
  const response = await client("/attendance-tracking/settings", {
    method: "PATCH",
    data: { gracePeriodMinutes },
    headers: authHeaders(),
  });
  return response as unknown as { gracePeriodMinutes: number };
};
