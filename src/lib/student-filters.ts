import type { FeeProfileStatus } from "@/lib/fees";

/** Account (login) status of a student. Not the same thing as the fee package status. */
export type AccountStatusFilter = "all" | "active" | "inactive";

export const ACCOUNT_STATUS_FILTERS: readonly AccountStatusFilter[] = [
  "all",
  "active",
  "inactive",
];

export const ACCOUNT_STATUS_LABELS: Record<AccountStatusFilter, string> = {
  all: "All students",
  active: "Active",
  inactive: "Inactive",
};

export const accountStatusToIsActive = (
  filter: AccountStatusFilter,
): boolean | undefined => (filter === "all" ? undefined : filter === "active");

/** Most urgent first. */
export const FEE_PROFILE_STATUSES: readonly FeeProfileStatus[] = [
  "expired",
  "expiring",
  "active",
  "upcoming",
  "none",
];

/** "Package …" wording keeps these distinct from the account Active / Inactive filter. */
export const FEE_PROFILE_STATUS_LABELS: Record<FeeProfileStatus, string> = {
  expired: "Package expired",
  expiring: "Ending soon",
  active: "Package active",
  upcoming: "Upcoming",
  none: "No fee package",
};

export const isFeeProfileStatus = (
  value: string | null | undefined,
): value is FeeProfileStatus =>
  value != null && (FEE_PROFILE_STATUSES as readonly string[]).includes(value);

export const isAccountStatusFilter = (
  value: string | null | undefined,
): value is AccountStatusFilter =>
  value != null && (ACCOUNT_STATUS_FILTERS as readonly string[]).includes(value);

/** Row + badge styling per fee status on the student list. */
export const FEE_PROFILE_STATUS_STYLES: Record<
  FeeProfileStatus,
  { row: string; avatar: string; badge: string }
> = {
  expired: {
    row: "bg-red-50 hover:bg-red-100",
    avatar: "ring-red-500",
    badge: "bg-red-100 text-red-800",
  },
  expiring: {
    row: "bg-yellow-50 hover:bg-yellow-100",
    avatar: "ring-yellow-500",
    badge: "bg-yellow-100 text-yellow-800",
  },
  active: {
    row: "bg-green-50 hover:bg-green-100",
    avatar: "ring-green-500",
    badge: "bg-green-100 text-green-800",
  },
  upcoming: {
    row: "bg-green-50 hover:bg-green-100",
    avatar: "ring-green-500",
    badge: "bg-green-100 text-green-800",
  },
  none: {
    row: "hover:bg-gray-50",
    avatar: "ring-gray-200",
    badge: "bg-gray-100 text-gray-600",
  },
};
