"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { FeeProfileStatus } from "@/lib/fees";
import {
  ACCOUNT_STATUS_FILTERS,
  ACCOUNT_STATUS_LABELS,
  FEE_PROFILE_STATUSES,
  FEE_PROFILE_STATUS_LABELS,
  type AccountStatusFilter,
} from "@/lib/student-filters";
import type { StudentCounts } from "@/types/user";

interface FilterChipProps {
  label: string;
  count: number | undefined;
  selected: boolean;
  /** Tailwind classes applied while selected. */
  selectedClassName: string;
  onClick: () => void;
}

function FilterChip({
  label,
  count,
  selected,
  selectedClassName,
  onClick,
}: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1",
        selected
          ? selectedClassName
          : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50",
      )}
    >
      <span>{label}</span>
      <span
        className={cn(
          "min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs tabular-nums",
          selected ? "bg-white/25" : "bg-gray-100 text-gray-600",
        )}
      >
        {count ?? "…"}
      </span>
    </button>
  );
}

function FilterGroup({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const labelId = useId();
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <span
        id={labelId}
        className="text-sm font-medium text-gray-700 sm:w-24 sm:shrink-0"
      >
        {label}
      </span>
      <div
        role="group"
        aria-labelledby={labelId}
        className="flex flex-wrap gap-2"
      >
        {children}
      </div>
    </div>
  );
}

const FEE_SELECTED_CLASSES: Record<FeeProfileStatus, string> = {
  expired: "border-red-600 bg-red-600 text-white",
  expiring: "border-yellow-500 bg-yellow-500 text-white",
  active: "border-green-600 bg-green-600 text-white",
  upcoming: "border-emerald-600 bg-emerald-600 text-white",
  none: "border-gray-600 bg-gray-600 text-white",
};

const SELECTED_DEFAULT = "border-blue-600 bg-blue-600 text-white";

interface StudentFiltersProps {
  counts: StudentCounts | undefined;
  accountStatus: AccountStatusFilter;
  onAccountStatusChange: (value: AccountStatusFilter) => void;
  feeStatus: FeeProfileStatus | null;
  onFeeStatusChange: (value: FeeProfileStatus | null) => void;
  /** Hide the fee filter for roles that cannot read fee data. */
  showFeeFilter: boolean;
  className?: string;
}

export function StudentFilters({
  counts,
  accountStatus,
  onAccountStatusChange,
  feeStatus,
  onFeeStatusChange,
  showFeeFilter,
  className,
}: StudentFiltersProps) {
  const accountCounts: Record<AccountStatusFilter, number | undefined> = {
    all: counts
      ? counts.byAccountStatus.active + counts.byAccountStatus.inactive
      : undefined,
    active: counts?.byAccountStatus.active,
    inactive: counts?.byAccountStatus.inactive,
  };

  const feeCounts = counts?.byFeeStatus ?? null;
  const allFeeCount = feeCounts
    ? FEE_PROFILE_STATUSES.reduce((sum, status) => sum + feeCounts[status], 0)
    : undefined;

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <FilterGroup label="Account">
        {ACCOUNT_STATUS_FILTERS.map((value) => (
          <FilterChip
            key={value}
            label={ACCOUNT_STATUS_LABELS[value]}
            count={accountCounts[value]}
            selected={accountStatus === value}
            selectedClassName={SELECTED_DEFAULT}
            onClick={() => onAccountStatusChange(value)}
          />
        ))}
      </FilterGroup>

      {showFeeFilter ? (
        <FilterGroup label="Fee package">
          <FilterChip
            label="All"
            count={allFeeCount}
            selected={feeStatus === null}
            selectedClassName={SELECTED_DEFAULT}
            onClick={() => onFeeStatusChange(null)}
          />
          {FEE_PROFILE_STATUSES.map((status) => (
            <FilterChip
              key={status}
              label={FEE_PROFILE_STATUS_LABELS[status]}
              count={feeCounts?.[status]}
              selected={feeStatus === status}
              selectedClassName={FEE_SELECTED_CLASSES[status]}
              onClick={() => onFeeStatusChange(status)}
            />
          ))}
        </FilterGroup>
      ) : null}
    </div>
  );
}
