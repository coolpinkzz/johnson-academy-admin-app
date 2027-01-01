"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowDownRight,
  ArrowUpRight,
  Clock3,
  ClipboardCheck,
  Minus,
  Percent,
  UserX,
} from "lucide-react";
import { getMrtReportingDashboard, reportingErrorMessage } from "@/services/mrtReporting";
import type { MrtBranchRow, MrtDashboardParams, MrtTeacherRow } from "@/types/mrtReporting";
import {
  MrtInstrumentScoreChart,
  MrtMonthlyTrendChart,
  MrtPerformanceMatrix,
  MrtScoreTrendChart,
  MrtStatusDonut,
  MrtStudentDistributionChart,
  MrtStudentTrendChart,
  MrtSubmissionRateCharts,
} from "./MrtAnalysisCharts";
import {
  formatCount,
  fairSubmissionScore,
  formatPercent,
  formatScore,
  formatSigned,
  monthLabel,
  sortByFairSubmissionScore,
  sortBySubmissionRate,
  submissionRate,
} from "./format";
import { toDashboardParams, type MrtFilterValues } from "./MrtFilters";
import { CompletionCell, CountCell, MrtLeaderboard, type LeaderboardColumn } from "./MrtLeaderboard";
import { MrtPrintHeading, MrtPrintTable } from "./MrtPrintTable";

const branchColumns: LeaderboardColumn<MrtBranchRow>[] = [
  {
    id: "name",
    header: "Branch",
    sortValue: (row) => row.branchName,
    render: (row) => row.branchName,
  },
  {
    id: "eligibleStudents",
    header: "Students",
    align: "right",
    sortValue: (row) => row.eligibleStudents,
    render: (row) => <CountCell value={row.eligibleStudents} />,
  },
  {
    id: "expected",
    header: "Expected reports",
    align: "right",
    sortValue: (row) => row.expected,
    render: (row) => <CountCell value={row.expected} />,
  },
  {
    id: "submitted",
    header: "Submitted reports",
    align: "right",
    sortValue: (row) => row.submitted,
    render: (row) => <CountCell value={row.submitted} />,
  },
  {
    id: "missing",
    header: "Pending",
    align: "right",
    sortValue: (row) => row.missing,
    render: (row) => <CountCell value={row.missing} />,
  },
  {
    id: "absent",
    header: "Absent reports",
    align: "right",
    sortValue: (row) => row.absent,
    render: (row) => <CountCell value={row.absent} />,
  },
  {
    id: "completionPercentage",
    header: "Submitted rate",
    align: "right",
    sortValue: (row) => (row.expected > 0 ? row.submitted / row.expected : null),
    render: (row) => <CompletionCell value={submissionRate(row.submitted, row.expected)} />,
  },
  {
    id: "averageTotalScore",
    header: "Avg. score",
    align: "right",
    sortValue: (row) => row.averageTotalScore,
    render: (row) => formatScore(row.averageTotalScore, 30),
  },
];

const teacherColumns: LeaderboardColumn<MrtTeacherRow>[] = [
  {
    id: "name",
    header: "Teacher",
    sortValue: (row) => row.teacherName,
    render: (row) => row.teacherName,
  },
  {
    id: "students",
    header: "Students",
    align: "right",
    sortValue: (row) => row.eligibleStudents,
    render: (row) => <CountCell value={row.eligibleStudents} />,
  },
  {
    id: "expected",
    header: "Expected reports",
    align: "right",
    sortValue: (row) => row.expected,
    render: (row) => <CountCell value={row.expected} />,
  },
  {
    id: "submitted",
    header: "Submitted reports",
    align: "right",
    sortValue: (row) => row.submitted,
    render: (row) => <CountCell value={row.submitted} />,
  },
  {
    id: "missing",
    header: "Pending",
    align: "right",
    sortValue: (row) => row.missing,
    render: (row) => <CountCell value={row.missing} />,
  },
  {
    id: "absent",
    header: "Absent reports",
    align: "right",
    sortValue: (row) => row.absent,
    render: (row) => <CountCell value={row.absent} />,
  },
  {
    id: "completionPercentage",
    header: "Submitted rate",
    align: "right",
    sortValue: (row) => (row.expected > 0 ? row.submitted / row.expected : null),
    render: (row) => <CompletionCell value={submissionRate(row.submitted, row.expected)} />,
  },
  {
    id: "averageTotalScore",
    header: "Avg. score",
    align: "right",
    sortValue: (row) => row.averageTotalScore,
    render: (row) => formatScore(row.averageTotalScore, 30),
  },
  {
    id: "mrtOnTime",
    header: "MRT on time",
    align: "right",
    sortValue: (row) => row.mrtOnTimeRate,
    render: (row) =>
      row.mrtOnTimeRate == null
        ? "—"
        : `${formatPercent(row.mrtOnTimeRate)} (${row.mrtOnTime}/${row.mrtOnTime + row.mrtLate})`,
  },
];

function ReportMetric({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-4 shadow-sm print:break-inside-avoid print:shadow-none">
      <div className={`rounded-lg p-2.5 ${tone}`}>{icon}</div>
      <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="text-2xl font-semibold tabular-nums text-gray-900">{value}</p>
      </div>
    </div>
  );
}

function AnalysisDeltaCard({
  label,
  value,
  delta,
  unit,
  digits = 0,
  favorsIncrease = true,
}: {
  label: string;
  value: string;
  delta: number | null;
  unit: string;
  digits?: number;
  favorsIncrease?: boolean | null;
}) {
  const isNeutral = delta == null || delta === 0 || favorsIncrease == null;
  const isFavorable =
    !isNeutral && delta != null && ((delta > 0) === favorsIncrease);
  const tone = isNeutral
    ? "text-gray-500"
    : isFavorable
      ? "text-emerald-700"
      : "text-rose-700";
  const ChangeIcon = isNeutral ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight;
  const changeText =
    delta == null
      ? "Comparison unavailable"
      : delta === 0
        ? "No change"
        : `${formatSigned(delta, digits)} ${unit}`;

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 print:break-inside-avoid">
      <p className="text-sm font-medium text-gray-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-gray-900">{value}</p>
      <p className={`mt-2 inline-flex items-center gap-1 text-sm font-medium ${tone}`}>
        <ChangeIcon className="h-4 w-4" aria-hidden />
        {changeText}
      </p>
    </div>
  );
}

function AnalysisFinding({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 print:break-inside-avoid">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-2 font-semibold text-gray-900">{value}</p>
      <p className="mt-1 text-sm text-gray-600">{detail}</p>
    </div>
  );
}

function rankByLowestSubmissionRate<
  T extends { submitted: number; expected: number; missing: number },
>(rows: T[]): T[] {
  return [...rows].sort((left, right) => {
    const leftRate = submissionRate(left.submitted, left.expected);
    const rightRate = submissionRate(right.submitted, right.expected);
    if (leftRate == null) return rightRate == null ? right.missing - left.missing : 1;
    if (rightRate == null) return -1;
    return leftRate - rightRate || right.missing - left.missing;
  });
}

export function MrtInspectionReport({ filters }: { filters: MrtFilterValues }) {
  const dashboardParams = toDashboardParams(filters);
  const trendFrom = (() => {
    const match = /^(\d{4})-(\d{2})$/.exec(filters.month);
    if (!match?.[1] || !match[2]) return filters.month;
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 11, 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  })();
  const trendParams: MrtDashboardParams = {
    ...(filters.branch ? { branch: filters.branch } : {}),
    ...(filters.teacherId ? { teacherId: filters.teacherId } : {}),
    ...(filters.instrument ? { instrument: filters.instrument } : {}),
    monthFrom: trendFrom,
    monthTo: filters.month,
  };

  const reportQuery = useQuery({
    queryKey: ["mrt-reporting", "inspection-report", dashboardParams],
    queryFn: () => getMrtReportingDashboard(dashboardParams),
    placeholderData: keepPreviousData,
  });

  const trendQuery = useQuery({
    queryKey: ["mrt-reporting", "inspection-trend", trendParams],
    queryFn: () => getMrtReportingDashboard(trendParams),
    placeholderData: keepPreviousData,
  });

  const report = reportQuery.data;
  const summary = report?.summary;
  const reportingMonth = report?.filters.monthFrom ?? filters.month;
  const comparison = report?.comparison;
  const currentTrendMonth = trendQuery.data?.months.find((row) => row.month === reportingMonth);
  const previousTrendMonth = trendQuery.data?.months.find(
    (row) => row.month === comparison?.previousMonth,
  );
  const scoreDelta =
    currentTrendMonth?.averageTotalScore != null && previousTrendMonth?.averageTotalScore != null
      ? currentTrendMonth.averageTotalScore - previousTrendMonth.averageTotalScore
      : null;
  const currentSubmissionRate = comparison
    ? submissionRate(comparison.current.submitted, comparison.current.expected)
    : null;
  const previousSubmissionRate = comparison
    ? submissionRate(comparison.previous.submitted, comparison.previous.expected)
    : null;
  const submissionRateDelta =
    currentSubmissionRate != null && previousSubmissionRate != null
      ? currentSubmissionRate - previousSubmissionRate
      : null;
  const studentDelta =
    currentTrendMonth?.eligibleStudents != null && previousTrendMonth?.eligibleStudents != null
      ? currentTrendMonth.eligibleStudents - previousTrendMonth.eligibleStudents
      : null;
  const rankedBranches = rankByLowestSubmissionRate(report?.branches ?? []).filter(
    (row) => row.expected > 0,
  );
  const rankedTeachers = rankByLowestSubmissionRate(report?.teachers ?? []).filter(
    (row) => row.expected > 0,
  );
  const branchesBySubmissionRate = sortBySubmissionRate(report?.branches ?? [], (row) => row.branchName).filter(
    (row) => row.expected > 0,
  );
  const teachersBySubmissionRate = sortBySubmissionRate(report?.teachers ?? [], (row) => row.teacherName).filter(
    (row) => row.expected > 0,
  );
  const printBranches = sortBySubmissionRate(report?.branches ?? [], (row) => row.branchName);
  const printTeachers = sortBySubmissionRate(report?.teachers ?? [], (row) => row.teacherName);
  const bestBranch = sortByFairSubmissionScore(rankedBranches, (row) => row.branchName)[0];
  const lowestSubmissionTeacher = rankedTeachers.find(
    (row) => (submissionRate(row.submitted, row.expected) ?? 100) < 100,
  );
  const highestMissingBranch = (report?.branches ?? [])
    .filter((row) => row.missing > 0)
    .sort((left, right) => right.missing - left.missing)[0];
  const highestScoreInstrument = (report?.instruments ?? [])
    .filter((row) => row.averageTotalScore != null)
    .sort((left, right) => (right.averageTotalScore ?? 0) - (left.averageTotalScore ?? 0))[0];
  const lowestScoreInstrument = (report?.instruments ?? [])
    .filter((row) => row.averageTotalScore != null)
    .sort((left, right) => (left.averageTotalScore ?? 0) - (right.averageTotalScore ?? 0))[0];
  const bestTeacher = teachersBySubmissionRate[0];
  return (
    <>
    <div className="mrt-screen-only space-y-5">
        {reportQuery.isError ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 print:hidden" role="alert">
            {reportingErrorMessage(reportQuery.error, "Unable to load the MRT inspection report.")}
          </p>
        ) : null}

        {reportQuery.isLoading && !report ? (
          <p className="rounded-xl border border-gray-200 bg-white px-4 py-8 text-center text-sm text-gray-500">
            Loading MRT inspection data…
          </p>
        ) : null}

        {summary ? (
          <>
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5 print:grid-cols-4">
              <ReportMetric
                label="Expected reports"
                value={formatCount(summary.expected)}
                icon={<ClipboardCheck className="h-5 w-5" />}
                tone="bg-blue-50 text-blue-700"
              />
              <ReportMetric
                label="Submitted"
                value={formatCount(summary.submitted)}
                icon={<ClipboardCheck className="h-5 w-5" />}
                tone="bg-emerald-50 text-emerald-700"
              />
              <ReportMetric
                label="Missing"
                value={formatCount(summary.missing)}
                icon={<Clock3 className="h-5 w-5" />}
                tone="bg-amber-50 text-amber-800"
              />
              <ReportMetric
                label="Absent"
                value={formatCount(summary.absent)}
                icon={<UserX className="h-5 w-5" />}
                tone="bg-slate-100 text-slate-700"
              />
              <ReportMetric
                label="Submitted rate"
                value={formatPercent(submissionRate(summary.submitted, summary.expected))}
                icon={<Percent className="h-5 w-5" />}
                tone="bg-violet-50 text-violet-700"
              />
            </section>

            <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {[
                {
                  label: "Fairly ranked branch leader",
                  name: bestBranch?.branchName,
                  metricLabel: "Adjusted score",
                  metricValue: bestBranch
                    ? fairSubmissionScore(bestBranch.submitted, bestBranch.expected)
                    : null,
                  observedRate: bestBranch
                    ? submissionRate(bestBranch.submitted, bestBranch.expected)
                    : null,
                  students: bestBranch?.eligibleStudents,
                  submitted: bestBranch?.submitted,
                  expected: bestBranch?.expected,
                  pending: bestBranch?.missing,
                  absent: bestBranch?.absent,
                },
                {
                  label: "Highest submitted-rate teacher",
                  name: bestTeacher?.teacherName,
                  metricLabel: "Submitted rate",
                  metricValue: bestTeacher
                    ? submissionRate(bestTeacher.submitted, bestTeacher.expected)
                    : null,
                  observedRate: null,
                  students: bestTeacher?.eligibleStudents,
                  submitted: bestTeacher?.submitted,
                  expected: bestTeacher?.expected,
                  pending: bestTeacher?.missing,
                  absent: bestTeacher?.absent,
                },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                  <p className="text-sm text-gray-500">{item.label}</p>
                  {item.name != null &&
                  item.students != null &&
                  item.expected != null &&
                  item.submitted != null &&
                  item.pending != null &&
                  item.absent != null &&
                  item.metricValue != null ? (
                    <>
                      <p className="mt-1 text-lg font-semibold text-gray-900">{item.name}</p>
                      <p className="mt-1 text-sm font-medium tabular-nums text-gray-800">
                        {item.metricLabel}: {formatPercent(item.metricValue)}
                      </p>
                      {item.observedRate != null ? (
                        <p className="mt-1 text-xs text-gray-600">
                          Observed submitted rate: {formatPercent(item.observedRate)}
                        </p>
                      ) : null}
                      <p className="mt-2 text-xs tabular-nums text-gray-600">
                        {formatCount(item.students)} students · {formatCount(item.submitted)} reports submitted ·{" "}
                        {formatCount(item.pending)} pending · {formatCount(item.absent)} absent
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        Status counts are report opportunities; one expected report per student, class, and course.
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-sm text-gray-500">No completion data for this selection.</p>
                  )}
                </div>
              ))}
            </section>
            <p className="text-xs text-gray-500">
              Branch ranking uses a 95% sample-size adjustment; the teacher leader is the highest observed submitted rate. Pending and absent both count as not submitted.
            </p>

            {trendQuery.isError ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 print:hidden" role="alert">
                {reportingErrorMessage(trendQuery.error, "Unable to load MRT trend data.")}
              </p>
            ) : null}
            <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <MrtMonthlyTrendChart rows={trendQuery.data?.months ?? []} />
              <MrtScoreTrendChart rows={trendQuery.data?.months ?? []} />
            </section>
            <MrtSubmissionRateCharts branches={branchesBySubmissionRate} teachers={teachersBySubmissionRate} />

            <details className="rounded-xl border border-gray-200 bg-white px-5 py-4 shadow-sm">
              <summary className="cursor-pointer font-semibold text-gray-900">More analytics</summary>
              <div className="mt-4 space-y-5">
            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm print:break-inside-avoid print:shadow-none">
              <h2 className="text-base font-semibold text-gray-900">Inspection findings</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-gray-700">
                {summary.expected === 0 ? (
                  <li>No reports were expected for the selected filters and month.</li>
                ) : summary.missing > 0 ? (
                  <li>{formatCount(summary.missing)} expected reports are missing and may need follow-up.</li>
                ) : (
                  <li>No missing reports were found for the selected filters and month.</li>
                )}
                {summary.absent > 0 ? (
                  <li>{formatCount(summary.absent)} students were marked absent.</li>
                ) : null}
                {report.comparison ? (
                  <li>
                    Submitted reports changed by {report.comparison.submittedDelta > 0 ? "+" : ""}
                    {formatCount(report.comparison.submittedDelta)} compared with{" "}
                    {monthLabel(report.comparison.previousMonth)}.
                  </li>
                ) : null}
                {report.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </section>

            {comparison ? (
              <section className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900">Month-over-month analysis</h2>
                    <p className="text-sm text-gray-500">
                      {monthLabel(comparison.month)} compared with {monthLabel(comparison.previousMonth)} using the same filters.
                      {" "}Submitted rate is submitted reports divided by expected reports; absences are separate.
                    </p>
                  </div>
                  {reportQuery.isFetching || trendQuery.isFetching ? (
                    <span className="text-xs text-gray-500">Updating comparison…</span>
                  ) : null}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
                  <AnalysisDeltaCard
                    label="Unique eligible students"
                    value={formatCount(summary.eligibleStudents ?? 0)}
                    delta={studentDelta}
                    unit="students"
                    favorsIncrease={null}
                  />
                  <AnalysisDeltaCard
                    label="Submitted rate"
                    value={formatPercent(currentSubmissionRate)}
                    delta={submissionRateDelta}
                    unit="pp"
                    digits={1}
                  />
                  <AnalysisDeltaCard
                    label="Expected reports"
                    value={formatCount(comparison.current.expected)}
                    delta={comparison.current.expected - comparison.previous.expected}
                    unit="reports"
                    favorsIncrease={null}
                  />
                  <AnalysisDeltaCard
                    label="Submitted reports"
                    value={formatCount(comparison.current.submitted)}
                    delta={comparison.submittedDelta}
                    unit="reports"
                    favorsIncrease={null}
                  />
                  <AnalysisDeltaCard
                    label="Missing reports"
                    value={formatCount(comparison.current.missing)}
                    delta={comparison.current.missing - comparison.previous.missing}
                    unit="reports"
                    favorsIncrease={false}
                  />
                  <AnalysisDeltaCard
                    label="Absent"
                    value={formatCount(comparison.current.absent)}
                    delta={comparison.current.absent - comparison.previous.absent}
                    unit="reports"
                    favorsIncrease={null}
                  />
                  <AnalysisDeltaCard
                    label="Average score"
                    value={formatScore(currentTrendMonth?.averageTotalScore, 30)}
                    delta={scoreDelta}
                    unit="pts"
                    digits={1}
                  />
                </div>
              </section>
            ) : null}

            <section className="space-y-3">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">What stands out</h2>
                <p className="text-sm text-gray-500">Highlights are ranked from the selected month and filters.</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {rankedBranches[0] ? (
                  <AnalysisFinding
                    label="Lowest branch submitted rate"
                    value={`${rankedBranches[0].branchName} · ${formatPercent(submissionRate(rankedBranches[0].submitted, rankedBranches[0].expected))}`}
                    detail={`${formatCount(rankedBranches[0].submitted)} of ${formatCount(rankedBranches[0].expected)} reports submitted.`}
                  />
                ) : null}
                {rankedBranches.length > 1 ? (
                  <AnalysisFinding
                    label="Highest branch submitted rate"
                    value={`${rankedBranches[rankedBranches.length - 1].branchName} · ${formatPercent(submissionRate(rankedBranches[rankedBranches.length - 1].submitted, rankedBranches[rankedBranches.length - 1].expected))}`}
                    detail={`${formatCount(rankedBranches[rankedBranches.length - 1].submitted)} of ${formatCount(rankedBranches[rankedBranches.length - 1].expected)} reports submitted.`}
                  />
                ) : null}
                {highestMissingBranch ? (
                  <AnalysisFinding
                    label="Most missing by branch"
                    value={highestMissingBranch.branchName}
                    detail={`${formatCount(highestMissingBranch.missing)} missing · ${formatPercent(submissionRate(highestMissingBranch.submitted, highestMissingBranch.expected))} submitted rate.`}
                  />
                ) : null}
                {lowestSubmissionTeacher ? (
                  <AnalysisFinding
                    label="Teacher follow-up · lowest submitted rate"
                    value={`${lowestSubmissionTeacher.teacherName} · ${formatPercent(submissionRate(lowestSubmissionTeacher.submitted, lowestSubmissionTeacher.expected))}`}
                    detail={`${formatCount(lowestSubmissionTeacher.submitted)} of ${formatCount(lowestSubmissionTeacher.expected)} submitted · ${formatCount(lowestSubmissionTeacher.missing)} missing · ${formatCount(lowestSubmissionTeacher.absent)} absent.`}
                  />
                ) : null}
                {highestScoreInstrument ? (
                  <AnalysisFinding
                    label="Highest average by instrument"
                    value={highestScoreInstrument.instrument}
                    detail={`${formatScore(highestScoreInstrument.averageTotalScore, 30)} from ${formatCount(highestScoreInstrument.submitted)} submitted reports.`}
                  />
                ) : null}
                {lowestScoreInstrument &&
                lowestScoreInstrument.instrument !== highestScoreInstrument?.instrument ? (
                  <AnalysisFinding
                    label="Lowest average by instrument"
                    value={lowestScoreInstrument.instrument}
                    detail={`${formatScore(lowestScoreInstrument.averageTotalScore, 30)} from ${formatCount(lowestScoreInstrument.submitted)} submitted reports.`}
                  />
                ) : null}
              </div>
            </section>

            <MrtStudentTrendChart rows={trendQuery.data?.months ?? []} />
            <MrtPerformanceMatrix
              branches={rankedBranches}
              teachers={rankedTeachers}
              instruments={report.instruments}
              baselineSubmissionRate={submissionRate(summary.submitted, summary.expected)}
              baselineScore={summary.averageTotalScore}
            />
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
              <MrtStatusDonut summary={summary} />
              <MrtStudentDistributionChart rows={report.branches} />
              <MrtInstrumentScoreChart rows={report.instruments} />
            </div>
              </div>
            </details>
          </>
        ) : null}

        {report?.branches.length ? (
          <details className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm print:break-inside-avoid print:shadow-none">
            <summary className="cursor-pointer border-b px-4 py-3">
              <span className="font-semibold text-gray-900">Branch details</span>
              <span className="mt-1 block text-sm text-gray-500">Sort each column to compare branch results.</span>
            </summary>
            <MrtLeaderboard
              title="Branch performance"
              description="Click a column heading to sort ascending or descending."
              rows={branchesBySubmissionRate}
              columns={branchColumns}
              getRowId={(branch) => branch.branch}
              isLoading={reportQuery.isLoading}
              defaultSortId="completionPercentage"
              emptyMessage="No branch reports match these filters."
            />
          </details>
        ) : null}

        {report?.teachers.length ? (
          <details className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm print:break-inside-avoid print:shadow-none">
            <summary className="cursor-pointer border-b px-4 py-3">
              <span className="font-semibold text-gray-900">Teacher details</span>
              <span className="mt-1 block text-sm text-gray-500">Submitted reports, missing reports, and average scores by teacher.</span>
            </summary>
            <MrtLeaderboard
              title="Teacher performance"
              description="Click a column heading to sort ascending or descending."
              rows={teachersBySubmissionRate}
              columns={teacherColumns}
              getRowId={(teacher) => teacher.teacherId}
              isLoading={reportQuery.isLoading}
              defaultSortId="completionPercentage"
              emptyMessage="No teacher reports match these filters."
            />
          </details>
        ) : null}

    </div>

    <div className="mrt-print-only mrt-print-root">
      <div className="mrt-print-content">
        <MrtPrintHeading
          title="MRT Dashboard — Teacher Inspection"
          description={`Submission performance and trends for ${monthLabel(reportingMonth)}. Submitted rate is submitted reports divided by expected reports; absent and pending are separate.`}
        />
        {reportQuery.isError ? (
          <p role="alert">{reportingErrorMessage(reportQuery.error, "Unable to load MRT analysis data.")}</p>
        ) : summary && report ? (
          <>
          <MrtPrintTable
            title="Summary"
            rows={[
              { label: "Expected reports", value: formatCount(summary.expected) },
              { label: "Submitted reports", value: formatCount(summary.submitted) },
              { label: "Pending reports", value: formatCount(summary.missing) },
              { label: "Absent reports", value: formatCount(summary.absent) },
              { label: "Unique eligible students", value: formatCount(summary.eligibleStudents ?? 0) },
              { label: "Submitted rate", value: formatPercent(submissionRate(summary.submitted, summary.expected)) },
            ]}
            columns={[
              { header: "Metric", render: (row) => row.label },
              { header: "Value", render: (row) => row.value },
            ]}
          />
          <MrtPrintTable
            title="Branch submission performance"
            rows={printBranches.map((row, index) => ({ row, rank: index + 1 }))}
            columns={[
              { header: "Rank", render: (item) => item.rank },
              { header: "Branch", render: (item) => item.row.branchName },
              { header: "Students", render: (item) => formatCount(item.row.eligibleStudents) },
              { header: "Expected", render: (item) => formatCount(item.row.expected) },
              { header: "Submitted", render: (item) => formatCount(item.row.submitted) },
              { header: "Pending", render: (item) => formatCount(item.row.missing) },
              { header: "Absent", render: (item) => formatCount(item.row.absent) },
              { header: "Submitted rate", render: (item) => formatPercent(submissionRate(item.row.submitted, item.row.expected)) },
              { header: "Fair score", render: (item) => formatPercent(fairSubmissionScore(item.row.submitted, item.row.expected)) },
              { header: "Average score", render: (item) => formatScore(item.row.averageTotalScore, 30) },
            ]}
          />
          <MrtPrintTable
            title="Teacher submission performance"
            rows={printTeachers.map((row, index) => ({ row, rank: index + 1 }))}
            columns={[
              { header: "Rank", render: (item) => item.rank },
              { header: "Teacher", render: (item) => item.row.teacherName },
              { header: "Students", render: (item) => formatCount(item.row.eligibleStudents) },
              { header: "Expected", render: (item) => formatCount(item.row.expected) },
              { header: "Submitted", render: (item) => formatCount(item.row.submitted) },
              { header: "Pending", render: (item) => formatCount(item.row.missing) },
              { header: "Absent", render: (item) => formatCount(item.row.absent) },
              { header: "Submitted rate", render: (item) => formatPercent(submissionRate(item.row.submitted, item.row.expected)) },
              { header: "Fair score", render: (item) => formatPercent(fairSubmissionScore(item.row.submitted, item.row.expected)) },
              { header: "Average score", render: (item) => formatScore(item.row.averageTotalScore, 30) },
            ]}
          />
          <MrtPrintTable
            title="Monthly trends"
            rows={trendQuery.data?.months ?? []}
            columns={[
              { header: "Month", render: (row) => row.monthLabel },
              { header: "Students", render: (row) => formatCount(row.eligibleStudents) },
              { header: "Expected", render: (row) => formatCount(row.expected) },
              { header: "Submitted", render: (row) => formatCount(row.submitted) },
              { header: "Pending", render: (row) => formatCount(row.missing) },
              { header: "Absent", render: (row) => formatCount(row.absent) },
              { header: "Submitted rate", render: (row) => formatPercent(submissionRate(row.submitted, row.expected)) },
              { header: "Average score", render: (row) => formatScore(row.averageTotalScore ?? null, 30) },
            ]}
          />
          <MrtPrintTable
            title="Instrument performance"
            rows={report.instruments}
            columns={[
              { header: "Instrument", render: (row) => row.instrument },
              { header: "Students", render: (row) => formatCount(row.eligibleStudents) },
              { header: "Expected", render: (row) => formatCount(row.expected) },
              { header: "Submitted", render: (row) => formatCount(row.submitted) },
              { header: "Pending", render: (row) => formatCount(row.missing) },
              { header: "Absent", render: (row) => formatCount(row.absent) },
              { header: "Submitted rate", render: (row) => formatPercent(submissionRate(row.submitted, row.expected)) },
              { header: "Average score", render: (row) => formatScore(row.averageTotalScore, 30) },
            ]}
          />
          {trendQuery.isError ? (
            <p role="alert">{reportingErrorMessage(trendQuery.error, "Monthly trend data could not be loaded.")}</p>
          ) : null}
          {report.notes.length ? (
            <MrtPrintTable
              title="Calculation notes"
              rows={report.notes}
              columns={[{ header: "Note", render: (note) => note }]}
            />
          ) : null}
          </>
        ) : null}
      </div>
    </div>
    </>
  );
}
