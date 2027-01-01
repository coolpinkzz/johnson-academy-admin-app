"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAttendanceTrackingDashboard,
  updateAttendanceTrackingGracePeriod,
} from "@/services/attendanceTracking";
import type {
  AttendanceTrackingQuery,
  AttendanceTrackingSession,
  AttendanceUpdateStatus,
} from "@/types/attendance";

const todayInIST = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
};

const shiftDate = (date: string, days: number) => {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

const formatTimestamp = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";

const statusLabels: Record<AttendanceUpdateStatus, string> = {
  pending: "Pending",
  untracked: "Timestamp unavailable",
  "on-time": "On Time",
  "post-class": "Post-class",
  delayed: "Delayed",
};

const statusClasses: Record<AttendanceUpdateStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  untracked: "bg-gray-100 text-gray-700",
  "on-time": "bg-emerald-100 text-emerald-800",
  "post-class": "bg-blue-100 text-blue-800",
  delayed: "bg-rose-100 text-rose-800",
};

function SessionTable({
  rows,
  expandedSession,
  onExpand,
}: {
  rows: AttendanceTrackingSession[];
  expandedSession: string | null;
  onExpand: (sessionId: string) => void;
}) {
  if (rows.length === 0) {
    return (
      <p className="p-5 text-sm text-gray-500">
        No scheduled classes match these filters.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200 text-sm">
        <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
          <tr>
            <th className="px-4 py-3">Teacher / batch</th>
            <th className="px-4 py-3">Scheduled class (IST)</th>
            <th className="px-4 py-3">Submitted / last modified (IST)</th>
            <th className="px-4 py-3">Students marked</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">History</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-white">
          {rows.map((row) => {
            const sessionId = `${row.classId}:${row.teacherId}:${row.scheduledDate}`;
            const isExpanded = expandedSession === sessionId;
            return (
              <SessionRows
                key={sessionId}
                row={row}
                isExpanded={isExpanded}
                onExpand={() => onExpand(sessionId)}
              />
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SessionRows({
  row,
  isExpanded,
  onExpand,
}: {
  row: AttendanceTrackingSession;
  isExpanded: boolean;
  onExpand: () => void;
}) {
  return (
    <>
      <tr>
        <td className="whitespace-nowrap px-4 py-3">
          <p className="font-medium text-gray-900">{row.teacherName}</p>
          <p className="text-xs text-gray-500">ID: {row.teacherId}</p>
          <p className="text-xs text-gray-500">{row.batchName}</p>
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-gray-700">
          {row.scheduledDate} · {row.scheduledStartTime}–{row.scheduledEndTime}
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-gray-700">
          {formatTimestamp(row.submittedAt)}
          <p className="text-xs text-gray-500">
            Last modified {formatTimestamp(row.lastModifiedAt)}
          </p>
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-gray-700">
          {row.markedStudents} / {row.expectedStudents}
        </td>
        <td className="whitespace-nowrap px-4 py-3">
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusClasses[row.status]}`}
          >
            {statusLabels[row.status]}
          </span>
        </td>
        <td className="whitespace-nowrap px-4 py-3">
          {row.changes.length ? (
            <button
              type="button"
              onClick={onExpand}
              className="text-blue-700 hover:underline"
            >
              {isExpanded ? "Hide" : `View ${row.changes.length} updates`}
            </button>
          ) : (
            <span className="text-gray-400">No audit history</span>
          )}
        </td>
      </tr>
      {isExpanded ? (
        <tr>
          <td colSpan={6} className="bg-gray-50 px-6 py-4">
            <p className="mb-2 text-sm font-semibold text-gray-800">
              Attendance edit history
            </p>
            <div className="space-y-1">
              {row.changes.map((change, index) => (
                <p
                  key={`${change.updatedAt}:${change.studentId}:${index}`}
                  className="text-xs text-gray-600"
                >
                  {formatTimestamp(change.updatedAt)} · {change.studentName}{" "}
                  marked {change.status}
                  {change.status === "cleared" ? " (attendance cleared)" : ""}
                  {change.updatedBy ? ` · updated by ${change.updatedBy}` : ""}
                </p>
              ))}
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}

export function AttendanceTrackingDashboard() {
  const today = useMemo(todayInIST, []);
  const [dateFrom, setDateFrom] = useState(() => shiftDate(today, -29));
  const [dateTo, setDateTo] = useState(today);
  const [branch, setBranch] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [status, setStatus] = useState<"" | AttendanceUpdateStatus>("");
  const [graceInput, setGraceInput] = useState<number | null>(null);
  const [expandedSession, setExpandedSession] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const params: AttendanceTrackingQuery = {
    dateFrom,
    dateTo,
    ...(branch ? { branch } : {}),
    ...(teacherId ? { teacherId } : {}),
  };
  const dashboardQuery = useQuery({
    queryKey: ["attendance-tracking", params],
    queryFn: () => getAttendanceTrackingDashboard(params),
    enabled: Boolean(dateFrom && dateTo && dateFrom <= dateTo),
  });
  const settingsMutation = useMutation({
    mutationFn: updateAttendanceTrackingGracePeriod,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["attendance-tracking"] }),
  });
  const data = dashboardQuery.data;
  const selectedTeacher = data?.teachers.find(
    (teacher) => teacher.teacherId === teacherId,
  );
  const filteredSessions = (data?.sessions ?? []).filter(
    (row) => !status || row.status === status,
  );
  const pendingSessions = filteredSessions.filter(
    (row) => row.status === "pending",
  );
  const submittedSessions = filteredSessions.filter(
    (row) => row.status !== "pending",
  );

  const handleTeacherSelect = (selectedId: string) => setTeacherId(selectedId);
  const sessionTableProps = {
    expandedSession,
    onExpand: (sessionId: string) =>
      setExpandedSession((current) =>
        current === sessionId ? null : sessionId,
      ),
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold text-gray-900">
          Teacher Attendance Update Tracking
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          Compare attendance submissions with scheduled class end times. All
          displayed timestamps use IST.
        </p>
        <p className="mt-1 text-xs text-gray-500">
          Existing attendance without recorded audit timestamps is labeled
          Timestamp unavailable; earlier submission times cannot be
          reconstructed.
        </p>
      </header>

      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-base font-semibold text-gray-900">Filters</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-sm text-gray-700">
            From
            <input
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              type="date"
              value={dateFrom}
              min={shiftDate(today, -180)}
              max={dateTo}
              onChange={(event) => setDateFrom(event.target.value)}
            />
          </label>
          <label className="text-sm text-gray-700">
            To
            <input
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              type="date"
              value={dateTo}
              min={dateFrom}
              max={today}
              onChange={(event) => setDateTo(event.target.value)}
            />
          </label>
          <label className="text-sm text-gray-700">
            Branch
            <select
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              value={branch}
              onChange={(event) => setBranch(event.target.value)}
            >
              <option value="">All branches</option>
              {(data?.filters.branches ?? []).map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-gray-700">
            Teacher
            <select
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              value={teacherId}
              onChange={(event) => handleTeacherSelect(event.target.value)}
            >
              <option value="">All teachers</option>
              {(data?.filters.teachers ?? []).map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-gray-700">
            Update status
            <select
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as "" | AttendanceUpdateStatus)
              }
            >
              <option value="">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="font-semibold text-gray-900">
            Post-class update window
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            On Time is by scheduled end; Post-class is within this many minutes;
            later updates are Delayed.
          </p>
        </div>
        <label className="text-sm text-gray-700">
          Grace minutes
          <input
            className="mt-1 block w-28 rounded-md border border-gray-300 px-3 py-2"
            type="number"
            min={0}
            max={360}
            value={graceInput ?? data?.settings.gracePeriodMinutes ?? 60}
            onChange={(event) => setGraceInput(Number(event.target.value))}
          />
        </label>
        <button
          type="button"
          disabled={
            settingsMutation.isPending ||
            (graceInput ?? data?.settings.gracePeriodMinutes) == null
          }
          onClick={() =>
            settingsMutation.mutate(
              graceInput ?? data?.settings.gracePeriodMinutes ?? 60,
            )
          }
          className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {settingsMutation.isPending ? "Saving…" : "Save window"}
        </button>
        {settingsMutation.isError ? (
          <p className="text-sm text-red-700" role="alert">
            Could not save the update window.
          </p>
        ) : null}
      </section>

      {dashboardQuery.isError ? (
        <p
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          Unable to load teacher attendance tracking. Check your access and try
          again.
        </p>
      ) : null}
      {dashboardQuery.isLoading ? (
        <p className="py-8 text-center text-sm text-gray-500">
          Loading attendance history…
        </p>
      ) : null}
      {dateFrom > dateTo ? (
        <p className="text-sm text-red-700" role="alert">
          Start date must be on or before end date.
        </p>
      ) : null}

      {data ? (
        <>
          <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="border-b px-4 py-3">
              <h2 className="font-semibold text-gray-900">
                Teacher consistency
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                Select a teacher to review their full history for this date
                range.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Teacher</th>
                    <th className="px-4 py-3">Scheduled</th>
                    <th className="px-4 py-3">Completed</th>
                    <th className="px-4 py-3">On time</th>
                    <th className="px-4 py-3">Delayed</th>
                    <th className="px-4 py-3">Pending</th>
                    <th className="px-4 py-3">Consistency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.teachers.map((teacher) => (
                    <tr
                      key={teacher.teacherId}
                      className={
                        teacher.teacherId === teacherId ? "bg-blue-50" : ""
                      }
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleTeacherSelect(teacher.teacherId)}
                          className="font-medium text-blue-700 hover:underline"
                        >
                          {teacher.teacherName}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        {teacher.totalScheduledClasses}
                      </td>
                      <td className="px-4 py-3">{teacher.completedUpdates}</td>
                      <td className="px-4 py-3">{teacher.onTimeUpdates}</td>
                      <td className="px-4 py-3">{teacher.delayedUpdates}</td>
                      <td className="px-4 py-3">{teacher.pendingAttendance}</td>
                      <td className="px-4 py-3">
                        {teacher.consistencyPercentage == null
                          ? "—"
                          : `${teacher.consistencyPercentage.toFixed(1)}%`}
                      </td>
                    </tr>
                  ))}
                  {data.teachers.length === 0 ? (
                    <tr>
                      <td
                        className="px-4 py-5 text-center text-gray-500"
                        colSpan={7}
                      >
                        No scheduled classes found for this range.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>

          {selectedTeacher ? (
            <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
              <div className="border-b px-4 py-3">
                <h2 className="font-semibold text-gray-900">
                  {selectedTeacher.teacherName} · Complete attendance history
                </h2>
                <p className="mt-1 text-sm text-gray-600">
                  Scheduled sessions and every recorded student attendance
                  update.
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  The status filter narrows the session lists; this history
                  includes all statuses.
                </p>
              </div>
              <SessionTable
                rows={data.sessions.filter(
                  (row) => row.teacherId === teacherId,
                )}
                {...sessionTableProps}
              />
            </section>
          ) : null}

          <section className="overflow-hidden rounded-xl border border-amber-200 bg-white shadow-sm">
            <div className="border-b border-amber-100 bg-amber-50 px-4 py-3">
              <h2 className="font-semibold text-gray-900">
                Pending attendance
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                Scheduled classes where attendance is not complete.
              </p>
            </div>
            <SessionTable rows={pendingSessions} {...sessionTableProps} />
          </section>

          <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="border-b px-4 py-3">
              <h2 className="font-semibold text-gray-900">
                Completed / timestamp-unavailable sessions
              </h2>
            </div>
            <SessionTable rows={submittedSessions} {...sessionTableProps} />
          </section>
        </>
      ) : null}
    </div>
  );
}
