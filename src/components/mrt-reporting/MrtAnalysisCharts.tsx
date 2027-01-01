"use client";

import { useState } from "react";
import type {
  MrtBranchRow,
  MrtInstrumentRow,
  MrtMetricSnapshot,
  MrtMonthRow,
  MrtTeacherRow,
} from "@/types/mrtReporting";
import { formatCount, formatPercent, monthLabel, sortBySubmissionRate, submissionRate } from "./format";

const STATUS_COLORS = {
  submitted: "#059669",
  absent: "#64748b",
  missing: "#d97706",
};

function ChartCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  const [tooltip, setTooltip] = useState<{ text: string; x: number; y: number } | null>(null);

  const showTooltip = (target: EventTarget | null, clientX?: number, clientY?: number) => {
    if (!(target instanceof Element)) return;
    const mark =
      target.closest<SVGElement>("[data-chart-tooltip]") ??
      target.closest<SVGElement>("circle, rect, path, line") ??
      target.closest<SVGElement>("[aria-label]");
    const card = target.closest("section");
    if (!mark || !card) {
      setTooltip(null);
      return;
    }

    const text =
      mark.getAttribute("data-chart-tooltip") ??
      mark.querySelector("title")?.textContent ??
      mark.getAttribute("aria-label") ??
      "";
    if (!text) {
      setTooltip(null);
      return;
    }

    const cardBounds = card.getBoundingClientRect();
    const markBounds = mark.getBoundingClientRect();
    const x = clientX ?? markBounds.left + markBounds.width / 2;
    const y = clientY ?? markBounds.top + markBounds.height / 2;
    setTooltip({
      text,
      x: Math.max(8, Math.min(x - cardBounds.left + 12, cardBounds.width - 210)),
      y: Math.max(8, Math.min(y - cardBounds.top + 12, cardBounds.height - 76)),
    });
  };

  return (
    <section
      className="relative min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm print:break-inside-avoid print:shadow-none sm:p-5"
      onMouseMove={(event) => showTooltip(event.target, event.clientX, event.clientY)}
      onMouseLeave={() => setTooltip(null)}
      onFocusCapture={(event) => showTooltip(event.target)}
      onBlurCapture={() => setTooltip(null)}
    >
      <h2 className="text-base font-semibold text-gray-900">{title}</h2>
      <p className="mt-1 text-sm text-gray-500">{description}</p>
      {children}
      {tooltip ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 max-w-48 whitespace-pre-line rounded-md bg-gray-900 px-3 py-2 text-xs leading-5 text-white shadow-lg"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          {tooltip.text}
        </div>
      ) : null}
    </section>
  );
}

function shortMonthLabel(month: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match?.[1] || !match[2]) return monthLabel(month);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    month: "short",
    year: "2-digit",
  }).format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1)));
}

export function MrtStatusDonut({ summary }: { summary: MrtMetricSnapshot }) {
  const values = [
    { key: "submitted", label: "Submitted", value: summary.submitted },
    { key: "absent", label: "Absent", value: summary.absent },
    { key: "missing", label: "Missing", value: summary.missing },
  ] as const;
  const total = values.reduce((sum, item) => sum + item.value, 0);
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <ChartCard
      title="Report status mix"
      description="How expected reports are split across submitted, absent, and missing."
    >
      {total === 0 ? (
        <p className="py-12 text-center text-sm text-gray-500">No expected reports in this selection.</p>
      ) : (
        <div className="flex flex-col items-center gap-5 py-5 sm:flex-row sm:justify-center">
          <svg
            viewBox="0 0 140 140"
            className="h-36 w-36 shrink-0"
            role="img"
            aria-label={values.map((item) => `${item.label}: ${item.value}`).join(", ")}
          >
            <circle cx="70" cy="70" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="20" />
            <g transform="rotate(-90 70 70)">
              {values.map((item) => {
                const length = (item.value / total) * circumference;
                const currentOffset = offset;
                offset += length;
                if (item.value === 0) return null;
                return (
                  <circle
                    key={item.key}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={STATUS_COLORS[item.key]}
                    strokeWidth="20"
                    strokeDasharray={`${length} ${circumference - length}`}
                    strokeDashoffset={-currentOffset}
                  >
                    <title>{`${item.label}: ${formatCount(item.value)} (${((item.value / total) * 100).toFixed(1)}%)`}</title>
                  </circle>
                );
              })}
            </g>
            <text x="70" y="66" textAnchor="middle" className="fill-gray-500 text-[10px]">
              Expected
            </text>
            <text x="70" y="84" textAnchor="middle" className="fill-gray-900 text-sm font-semibold">
              {formatCount(summary.expected)}
            </text>
          </svg>
          <ul className="w-full max-w-56 space-y-3">
            {values.map((item) => (
              <li key={item.key} className="flex items-center justify-between gap-4 text-sm">
                <span className="flex items-center gap-2 text-gray-700">
                  <span
                    className="h-3 w-3 rounded-sm"
                    style={{ backgroundColor: STATUS_COLORS[item.key] }}
                    aria-hidden
                  />
                  {item.label}
                </span>
                <span className="tabular-nums text-gray-900">
                  {formatCount(item.value)}{" "}
                  <span className="text-gray-500">
                    ({total ? `${((item.value / total) * 100).toFixed(0)}%` : "0%"})
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}

export function MrtMonthlyTrendChart({ rows }: { rows: MrtMonthRow[] }) {
  const width = 820;
  const height = 250;
  const left = 48;
  const right = 28;
  const top = 24;
  const bottom = 44;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const slotWidth = rows.length > 0 ? plotWidth / rows.length : plotWidth;
  const percentY = (value: number) => top + plotHeight - (Math.min(100, Math.max(0, value)) / 100) * plotHeight;
  const points = rows.map((row, index) => {
    const rate = submissionRate(row.submitted, row.expected);
    return {
      x: left + (index + 0.5) * slotWidth,
      y: rate == null ? null : percentY(rate),
      rate,
      row,
    };
  });
  const linePaths = points.slice(1).flatMap((point, index) => {
    const previous = points[index];
    if (previous?.y == null || point.y == null) return [];
    return [`M ${previous.x} ${previous.y} L ${point.x} ${point.y}`];
  });

  return (
    <ChartCard
      title="Monthly report completion"
      description="Submitted reports as a percentage of expected reports over the last 12 months. Hover over a point for the counts."
    >
      {rows.length === 0 ? (
        <p className="py-12 text-center text-sm text-gray-500">No monthly data is available for this selection.</p>
      ) : (
        <div className="mt-4 overflow-x-auto print:overflow-visible">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto min-w-[640px] w-full"
            role="img"
            aria-label="Monthly submitted report percentage trend"
          >
            {[0, 25, 50, 75, 100].map((value) => {
              const y = percentY(value);
              return (
                <g key={value}>
                  <line x1={left} x2={width - right} y1={y} y2={y} stroke="#e5e7eb" />
                  <text x={left - 8} y={y + 4} textAnchor="end" className="fill-gray-500 text-[10px]">
                    {value}%
                  </text>
                </g>
              );
            })}
            {linePaths.map((path, index) => (
              <path key={index} d={path} fill="none" stroke="#2563eb" strokeWidth="3" />
            ))}
            {points.map((point) =>
              point.y == null ? null : (
                <circle
                  key={point.row.month}
                  cx={point.x}
                  cy={point.y}
                  r="5"
                  fill="#2563eb"
                  stroke="white"
                  strokeWidth="2"
                  tabIndex={0}
                  data-chart-tooltip={`${monthLabel(point.row.month)}\nSubmitted: ${formatCount(point.row.submitted)} / ${formatCount(point.row.expected)} (${formatPercent(point.rate)})\nMissing: ${formatCount(point.row.missing)} · Absent: ${formatCount(point.row.absent)}`}
                  aria-label={`${monthLabel(point.row.month)}: ${formatCount(point.row.submitted)} of ${formatCount(point.row.expected)} submitted, ${formatPercent(point.rate)}, ${formatCount(point.row.missing)} missing, ${formatCount(point.row.absent)} absent`}
                >
                  <title>{`${monthLabel(point.row.month)}: ${formatPercent(point.rate)}`}</title>
                </circle>
              ),
            )}
            {points.map((point) => (
              <text
                key={`${point.row.month}-label`}
                x={point.x}
                y={height - bottom + 20}
                textAnchor="middle"
                className="fill-gray-600 text-[10px]"
              >
                {shortMonthLabel(point.row.month)}
              </text>
            ))}
          </svg>
        </div>
      )}
    </ChartCard>
  );
}

export function MrtStudentTrendChart({ rows }: { rows: MrtMonthRow[] }) {
  const width = 820;
  const height = 250;
  const left = 44;
  const right = 28;
  const top = 20;
  const bottom = 42;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const slotWidth = rows.length > 0 ? plotWidth / rows.length : plotWidth;
  const barWidth = Math.min(34, slotWidth * 0.58);
  const highestCount = Math.max(0, ...rows.map((row) => row.eligibleStudents ?? 0));
  const countMax = Math.max(4, Math.ceil(highestCount / 4) * 4);
  const countY = (value: number) => top + plotHeight - (value / countMax) * plotHeight;

  return (
    <ChartCard
      title="Eligible student trend"
      description="Unique students with an eligible enrollment in each month, across the selected filters."
    >
      {rows.length === 0 ? (
        <p className="py-12 text-center text-sm text-gray-500">No student-count history is available for this selection.</p>
      ) : (
        <div className="overflow-x-auto print:overflow-visible">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto min-w-[640px] w-full"
            role="img"
            aria-label="Unique eligible student count by month"
          >
            {Array.from({ length: 5 }, (_, index) => {
              const value = (countMax / 4) * index;
              const y = countY(value);
              return (
                <g key={index}>
                  <line x1={left} x2={width - right} y1={y} y2={y} stroke="#e5e7eb" strokeDasharray="3 4" />
                  <text x={left - 8} y={y + 4} textAnchor="end" className="fill-gray-500 text-[10px]">
                    {formatCount(value)}
                  </text>
                </g>
              );
            })}
            {rows.map((row, index) => {
              const count = row.eligibleStudents ?? 0;
              const center = left + (index + 0.5) * slotWidth;
              const y = countY(count);
              return (
                <g key={row.month}>
                  {count > 0 ? (
                    <rect
                      x={center - barWidth / 2}
                      y={y}
                      width={barWidth}
                      height={top + plotHeight - y}
                      rx="4"
                      fill="#0284c7"
                    >
                      <title>{`${row.monthLabel}: ${formatCount(count)} eligible students`}</title>
                    </rect>
                  ) : null}
                  {count > 0 ? (
                    <text x={center} y={y - 5} textAnchor="middle" className="fill-gray-700 text-[10px] font-medium">
                      {formatCount(count)}
                    </text>
                  ) : null}
                  <text
                    x={center}
                    y={height - bottom + 20}
                    textAnchor="middle"
                    className="fill-gray-600 text-[10px]"
                  >
                    {shortMonthLabel(row.month)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </ChartCard>
  );
}

export function MrtScoreTrendChart({ rows }: { rows: MrtMonthRow[] }) {
  const width = 820;
  const height = 250;
  const left = 44;
  const right = 28;
  const top = 20;
  const bottom = 42;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const slotWidth = rows.length > 0 ? plotWidth / rows.length : plotWidth;
  const scoreY = (value: number) => top + plotHeight - (Math.min(30, Math.max(0, value)) / 30) * plotHeight;
  const points = rows.map((row, index) => ({
    x: left + (index + 0.5) * slotWidth,
    y: row.averageTotalScore == null ? null : scoreY(row.averageTotalScore),
    row,
  }));
  const linePaths = points.slice(1).flatMap((point, index) => {
    const previous = points[index];
    if (previous?.y == null || point.y == null) return [];
    return [`M ${previous.x} ${previous.y} L ${point.x} ${point.y}`];
  });
  const scoredMonths = rows.filter((row) => row.averageTotalScore != null).length;

  return (
    <ChartCard
      title="Average score trend"
      description="Average MRT total score by month, out of 30. Months without submitted scores are left blank."
    >
      {scoredMonths === 0 ? (
        <p className="py-12 text-center text-sm text-gray-500">No submitted scores are available for this period.</p>
      ) : (
        <div className="overflow-x-auto print:overflow-visible">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto min-w-[640px] w-full"
            role="img"
            aria-label="Average MRT total score trend out of 30"
          >
            {Array.from({ length: 4 }, (_, index) => {
              const value = index * 10;
              const y = scoreY(value);
              return (
                <g key={value}>
                  <line x1={left} x2={width - right} y1={y} y2={y} stroke="#e5e7eb" strokeDasharray="3 4" />
                  <text x={left - 8} y={y + 4} textAnchor="end" className="fill-gray-500 text-[10px]">
                    {value}
                  </text>
                </g>
              );
            })}
            {linePaths.map((path, index) => (
              <path key={index} d={path} fill="none" stroke="#7c3aed" strokeWidth="2.5" />
            ))}
            {points.map((point) => {
              const score = point.row.averageTotalScore;
              if (point.y == null || score == null) return null;
              return (
                <circle
                  key={point.row.month}
                  cx={point.x}
                  cy={point.y}
                  r="4"
                  fill="#7c3aed"
                  stroke="white"
                  strokeWidth="1.5"
                >
                  <title>{`${point.row.monthLabel}: ${score.toFixed(1)} / 30`}</title>
                </circle>
              );
            })}
            {points.map((point) => (
              <text
                key={`${point.row.month}-label`}
                x={point.x}
                y={height - bottom + 20}
                textAnchor="middle"
                className="fill-gray-600 text-[10px]"
              >
                {shortMonthLabel(point.row.month)}
              </text>
            ))}
          </svg>
        </div>
      )}
    </ChartCard>
  );
}

export function MrtInstrumentScoreChart({
  rows,
}: {
  rows: MrtInstrumentRow[];
}) {
  const scoredRows = rows
    .filter((row) => row.averageTotalScore != null)
    .sort((left, right) => (right.averageTotalScore ?? 0) - (left.averageTotalScore ?? 0));

  return (
    <ChartCard
      title="Average score by instrument"
      description="Average total score out of 30. Report counts provide context for each comparison."
    >
      {scoredRows.length === 0 ? (
        <p className="py-12 text-center text-sm text-gray-500">No instrument scores are available for this selection.</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {scoredRows.map((row) => {
            const score = row.averageTotalScore ?? 0;
            const width = Math.min(100, Math.max(0, (score / 30) * 100));
            return (
              <li key={row.instrument} className="grid grid-cols-[minmax(5rem,1fr)_minmax(5rem,2fr)_auto] items-center gap-3 text-sm">
                <span className="truncate text-gray-700" title={row.instrument}>{row.instrument}</span>
                <span
                  className="h-3 overflow-hidden rounded-full bg-gray-100"
                  role="img"
                  aria-label={`${row.instrument}: ${score.toFixed(1)} out of 30`}
                >
                  <span className="block h-full rounded-full bg-violet-600" style={{ width: `${width}%` }} />
                </span>
                <span className="w-20 text-right tabular-nums text-gray-900">{score.toFixed(1)} / 30</span>
                <span className="col-start-2 col-end-4 -mt-2 text-xs text-gray-500">
                  {formatCount(row.submitted)} submitted reports
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </ChartCard>
  );
}

type MatrixDimension = "branch" | "teacher" | "instrument";

type MatrixRow = {
  id: string;
  label: string;
  expected: number;
  submissionRate: number | null;
  averageTotalScore: number | null;
};

const MATRIX_DIMENSIONS: { id: MatrixDimension; label: string }[] = [
  { id: "branch", label: "Branch" },
  { id: "teacher", label: "Teacher" },
  { id: "instrument", label: "Instrument" },
];

export function MrtPerformanceMatrix({
  branches,
  teachers,
  instruments,
  baselineSubmissionRate,
  baselineScore,
}: {
  branches: MrtBranchRow[];
  teachers: MrtTeacherRow[];
  instruments: MrtInstrumentRow[];
  baselineSubmissionRate: number | null;
  baselineScore: number | null;
}) {
  const [dimension, setDimension] = useState<MatrixDimension>("branch");
  const rows: MatrixRow[] = {
    branch: branches.map((row) => ({
      id: row.branch,
      label: row.branchName,
      expected: row.expected,
      submissionRate: submissionRate(row.submitted, row.expected),
      averageTotalScore: row.averageTotalScore,
    })),
    teacher: teachers.map((row) => ({
      id: row.teacherId,
      label: row.teacherName,
      expected: row.expected,
      submissionRate: submissionRate(row.submitted, row.expected),
      averageTotalScore: row.averageTotalScore,
    })),
    instrument: instruments.map((row) => ({
      id: row.instrument,
      label: row.instrument,
      expected: row.expected,
      submissionRate: submissionRate(row.submitted, row.expected),
      averageTotalScore: row.averageTotalScore,
    })),
  }[dimension].filter(
    (row) =>
      row.expected > 0 &&
      row.submissionRate != null &&
      row.averageTotalScore != null,
  );

  const width = 820;
  const height = 370;
  const left = 64;
  const right = 28;
  const top = 26;
  const bottom = 54;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const showLabels = rows.length <= 12;
  const x = (value: number) =>
    left + (Math.min(100, Math.max(0, value)) / 100) * plotWidth;
  const y = (value: number) =>
    top + plotHeight - (Math.min(30, Math.max(0, value)) / 30) * plotHeight;
  const maxExpected = Math.max(1, ...rows.map((row) => row.expected));

  return (
    <ChartCard
      title="Performance matrix"
      description="Compare submitted rate and average score by group. Dashed lines mark the overall averages for the current filters."
    >
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1" aria-label="Compare groups by">
          {MATRIX_DIMENSIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setDimension(item.id)}
              aria-pressed={dimension === item.id}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                dimension === item.id
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-gray-500">
          Bubble size represents expected reports; position shows score and submitted rate.
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="py-12 text-center text-sm text-gray-500">
          No groups have both submitted-rate and score data for this selection.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto min-w-[640px] w-full"
            role="img"
            aria-label={`MRT ${dimension} performance matrix comparing submitted rate with average score out of 30`}
          >
            {[0, 25, 50, 75, 100].map((tick) => (
              <g key={`x-${tick}`}>
                <line
                  x1={x(tick)}
                  x2={x(tick)}
                  y1={top}
                  y2={top + plotHeight}
                  stroke="#e5e7eb"
                  strokeDasharray="3 4"
                />
                <text
                  x={x(tick)}
                  y={height - bottom + 22}
                  textAnchor="middle"
                  className="fill-gray-500 text-[10px]"
                >
                  {tick}%
                </text>
              </g>
            ))}
            {[0, 10, 20, 30].map((tick) => (
              <g key={`y-${tick}`}>
                <line
                  x1={left}
                  x2={width - right}
                  y1={y(tick)}
                  y2={y(tick)}
                  stroke="#e5e7eb"
                  strokeDasharray="3 4"
                />
                <text
                  x={left - 10}
                  y={y(tick) + 4}
                  textAnchor="end"
                  className="fill-gray-500 text-[10px]"
                >
                  {tick}
                </text>
              </g>
            ))}
            {baselineSubmissionRate != null ? (
              <line
                x1={x(baselineSubmissionRate)}
                x2={x(baselineSubmissionRate)}
                y1={top}
                y2={top + plotHeight}
                stroke="#64748b"
                strokeDasharray="6 4"
                strokeWidth="1.5"
              >
                <title>{`Overall submitted rate: ${formatPercent(baselineSubmissionRate)}`}</title>
              </line>
            ) : null}
            {baselineScore != null ? (
              <line
                x1={left}
                x2={width - right}
                y1={y(baselineScore)}
                y2={y(baselineScore)}
                stroke="#64748b"
                strokeDasharray="6 4"
                strokeWidth="1.5"
              >
                <title>{`Overall average score: ${baselineScore.toFixed(1)} out of 30`}</title>
              </line>
            ) : null}
            {rows.map((row) => {
              const rate = row.submissionRate ?? 0;
              const score = row.averageTotalScore ?? 0;
              const aboveSubmissionRate =
                baselineSubmissionRate != null && rate >= baselineSubmissionRate;
              const aboveScore = baselineScore != null && score >= baselineScore;
              const fill =
                baselineSubmissionRate == null || baselineScore == null
                  ? "#64748b"
                  : aboveSubmissionRate && aboveScore
                    ? "#059669"
                    : aboveSubmissionRate
                      ? "#d97706"
                      : aboveScore
                        ? "#2563eb"
                        : "#dc2626";
              const radius = 5 + (Math.sqrt(row.expected) / Math.sqrt(maxExpected)) * 8;
              return (
                <g key={row.id}>
                  <circle
                    cx={x(rate)}
                    cy={y(score)}
                    r={radius}
                    fill={fill}
                    fillOpacity="0.82"
                    stroke="white"
                    strokeWidth="2"
                    className="focus:stroke-slate-900 focus:stroke-[3]"
                    tabIndex={0}
                    aria-label={`${row.label}: ${formatPercent(rate)} submitted rate, ${score.toFixed(1)} out of 30 average score, ${formatCount(row.expected)} expected reports`}
                  >
                    <title>
                      {`${row.label}: ${formatPercent(rate)} submitted rate, ${score.toFixed(1)} / 30 average score, ${formatCount(row.expected)} expected reports`}
                    </title>
                  </circle>
                  {showLabels ? (
                    <text
                      x={x(rate) + radius + 3}
                      y={y(score) + 4}
                      className="fill-gray-700 text-[10px]"
                    >
                      {row.label.length > 18 ? `${row.label.slice(0, 17)}…` : row.label}
                    </text>
                  ) : null}
                </g>
              );
            })}
            <text
              x={left + plotWidth / 2}
              y={height - 7}
              textAnchor="middle"
              className="fill-gray-600 text-[11px] font-medium"
            >
              Submitted rate
            </text>
            <text
              transform={`translate(14 ${top + plotHeight / 2}) rotate(-90)`}
              textAnchor="middle"
              className="fill-gray-600 text-[11px] font-medium"
            >
              Average score / 30
            </text>
          </svg>
        </div>
      )}
      {baselineSubmissionRate != null && baselineScore != null ? (
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-600">
          {[
            { label: "Above both averages", color: "#059669" },
            { label: "Higher submitted rate, lower score", color: "#d97706" },
            { label: "Lower submitted rate, higher score", color: "#2563eb" },
            { label: "Below both averages", color: "#dc2626" },
          ].map((item) => (
            <span key={item.label} className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} aria-hidden />
              {item.label}
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-xs text-gray-500">
          Colors are neutral because the overall submitted rate or score average is unavailable.
        </p>
      )}
    </ChartCard>
  );
}

export function MrtStudentDistributionChart({ rows }: { rows: MrtBranchRow[] }) {
  const sortedRows = [...rows].sort((left, right) => right.eligibleStudents - left.eligibleStudents);
  const maxStudents = Math.max(1, ...sortedRows.map((row) => row.eligibleStudents));

  return (
    <ChartCard
      title="Eligible students by branch"
      description="Unique students per branch. A student enrolled across branches can appear in more than one count."
    >
      {sortedRows.length === 0 ? (
        <p className="py-12 text-center text-sm text-gray-500">No branch student counts are available for this selection.</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {sortedRows.map((row) => {
            const width = Math.min(100, (row.eligibleStudents / maxStudents) * 100);
            return (
              <li key={row.branch} className="grid grid-cols-[minmax(5rem,1fr)_minmax(5rem,2fr)_auto] items-center gap-3 text-sm">
                <span className="truncate text-gray-700" title={row.branchName}>{row.branchName}</span>
                <span
                  className="h-3 overflow-hidden rounded-full bg-gray-100"
                  role="img"
                  aria-label={`${row.branchName}: ${formatCount(row.eligibleStudents)} eligible students`}
                >
                  <span className="block h-full rounded-full bg-sky-600" style={{ width: `${width}%` }} />
                </span>
                <span className="w-20 text-right tabular-nums text-gray-900">
                  {formatCount(row.eligibleStudents)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </ChartCard>
  );
}

function SubmissionRateBars({
  rows,
}: {
  rows: {
    id: string;
    name: string;
    eligibleStudents: number;
    expected: number;
    submitted: number;
    absent: number;
    missing: number;
  }[];
}) {
  if (rows.length === 0) {
    return <p className="py-10 text-center text-sm text-gray-500">No data is available for this selection.</p>;
  }

  const sortedRows = sortBySubmissionRate(rows, (row) => row.name);

  return (
    <ul className="mt-5 space-y-4">
      {sortedRows.map((row) => {
        const rate = submissionRate(row.submitted, row.expected);
        const percentage = rate == null ? 0 : Math.min(100, Math.max(0, rate));
        return (
          <li key={row.id} className="grid grid-cols-[minmax(5rem,1fr)_minmax(5rem,2fr)_auto] items-center gap-3 text-sm">
            <span className="truncate text-gray-700" title={row.name}>{row.name}</span>
            <span
              className="h-3 overflow-hidden rounded-full bg-gray-100"
              role="img"
              data-chart-tooltip={`${row.name}\nStudents: ${formatCount(row.eligibleStudents)}\nSubmitted: ${formatCount(row.submitted)} / ${formatCount(row.expected)} reports (${formatPercent(rate)})\nPending: ${formatCount(row.missing)} · Absent: ${formatCount(row.absent)}`}
              aria-label={`${row.name}: ${formatCount(row.eligibleStudents)} students, ${formatCount(row.submitted)} of ${formatCount(row.expected)} reports submitted, ${formatPercent(rate)}, ${formatCount(row.missing)} pending, ${formatCount(row.absent)} absent`}
            >
              <span
                className="block h-full rounded-full bg-blue-600"
                style={{ width: `${percentage}%` }}
              />
            </span>
            <span className="w-20 text-right tabular-nums text-gray-900">
              {formatPercent(rate)}
            </span>
            <span className="col-start-2 col-end-4 -mt-2 text-xs text-gray-500">
              {formatCount(row.eligibleStudents)} students · {formatCount(row.submitted)} submitted ·{" "}
              {formatCount(row.missing)} pending · {formatCount(row.absent)} absent
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function MrtSubmissionRateCharts({
  branches,
  teachers,
}: {
  branches: MrtBranchRow[];
  teachers: MrtTeacherRow[];
}) {
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <ChartCard
        title="Submitted rate by branch"
        description="Ordered by submitted rate. Counts are reports, with unique students shown separately."
      >
        <SubmissionRateBars
          rows={branches.map((row) => ({
            id: row.branch,
            name: row.branchName,
            eligibleStudents: row.eligibleStudents,
            expected: row.expected,
            submitted: row.submitted,
            absent: row.absent,
            missing: row.missing,
          }))}
        />
      </ChartCard>
      <ChartCard
        title="Submitted rate by teacher"
        description="Ordered by submitted rate. Counts are reports, with unique students shown separately."
      >
        <SubmissionRateBars
          rows={teachers.map((row) => ({
            id: row.teacherId,
            name: row.teacherName,
            eligibleStudents: row.eligibleStudents,
            expected: row.expected,
            submitted: row.submitted,
            absent: row.absent,
            missing: row.missing,
          }))}
        />
      </ChartCard>
    </div>
  );
}
