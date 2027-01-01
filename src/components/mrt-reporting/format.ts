export function currentReportingMonth(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  if (!year || !month) return "";
  return `${year}-${month}`;
}

export function formatScore(value: number | null | undefined, outOf: number): string {
  if (value == null || Number.isNaN(value)) return "—";
  const shown = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return `${shown} / ${outOf}`;
}

export function isMrtAbsent(record: {
  status?: string;
  isAbsent?: boolean;
}): boolean {
  return record.status === "absent" || record.isAbsent === true;
}

export function mrtStatusLabel(status: string, isAbsent?: boolean): string {
  if (status === "absent" || isAbsent) return "Absent";
  if (status === "submitted") return "Submitted";
  return "Missing";
}

export function formatPercent(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return `${value.toFixed(1)}%`;
}

export function submissionRate(submitted: number, expected: number): number | null {
  if (expected <= 0) return null;
  return Math.round((submitted / expected) * 1000) / 10;
}

export function fairSubmissionScore(submitted: number, expected: number): number | null {
  if (expected <= 0) return null;
  const confidence = 1.96;
  const confidenceSquared = confidence * confidence;
  const rate = submitted / expected;
  const denominator = 1 + confidenceSquared / expected;
  const center = rate + confidenceSquared / (2 * expected);
  const margin =
    confidence *
    Math.sqrt((rate * (1 - rate) + confidenceSquared / (4 * expected)) / expected);

  return ((center - margin) / denominator) * 100;
}

type SubmissionMetrics = {
  submitted: number;
  expected: number;
  eligibleStudents: number;
};

export function sortBySubmissionRate<T extends SubmissionMetrics>(
  rows: T[],
  getName: (row: T) => string,
): T[] {
  return [...rows].sort((left, right) => {
    const leftRate = left.expected > 0 ? left.submitted / left.expected : null;
    const rightRate = right.expected > 0 ? right.submitted / right.expected : null;
    if (leftRate == null && rightRate != null) return 1;
    if (rightRate == null && leftRate != null) return -1;
    if (leftRate != null && rightRate != null && leftRate !== rightRate) return rightRate - leftRate;
    return right.eligibleStudents - left.eligibleStudents || getName(left).localeCompare(getName(right));
  });
}

export function sortByFairSubmissionScore<T extends SubmissionMetrics>(
  rows: T[],
  getName: (row: T) => string,
): T[] {
  return [...rows].sort((left, right) => {
    const leftScore = fairSubmissionScore(left.submitted, left.expected) ?? Number.NEGATIVE_INFINITY;
    const rightScore = fairSubmissionScore(right.submitted, right.expected) ?? Number.NEGATIVE_INFINITY;
    if (leftScore === Number.NEGATIVE_INFINITY && rightScore !== Number.NEGATIVE_INFINITY) return 1;
    if (rightScore === Number.NEGATIVE_INFINITY && leftScore !== Number.NEGATIVE_INFINITY) return -1;
    if (leftScore !== rightScore) return rightScore - leftScore;
    return (
      right.eligibleStudents - left.eligibleStudents ||
      right.submitted - left.submitted ||
      getName(left).localeCompare(getName(right))
    );
  });
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

export function formatSigned(value: number | null, digits = 0): string {
  if (value == null || Number.isNaN(value)) return "—";
  const formatted = digits > 0 ? value.toFixed(digits) : String(value);
  if (value > 0) return `+${formatted}`;
  return formatted;
}

export function formatSubmittedAt(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function monthLabel(month: string, fallbackLabel?: string): string {
  if (fallbackLabel) return fallbackLabel;
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match?.[1] || !match[2]) return month;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    month: "short",
    year: "numeric",
  }).format(date);
}
