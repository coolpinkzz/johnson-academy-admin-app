"use client";

import { StatCountCard, type StatCountTone } from "@/components/StatCountCard";
import { STUDENT_BRANCHES, type StudentBranch } from "@/services/student";
import type { StudentCounts } from "@/types/user";
import { useAuth } from "@/services/auth";
import { cn } from "@/lib/utils";
import { useMemo } from "react";

const BRANCH_TONES: Record<StudentBranch, StatCountTone> = {
  "1": "emerald",
  "2": "amber",
  "3": "violet",
  "4": "rose",
};

interface StudentBranchCountCardsProps {
  /** Filter-aware counts from `useStudentCounts`; undefined while first loading. */
  counts: StudentCounts | undefined;
  selectedBranch: StudentBranch | null;
  onBranchChange: (branch: StudentBranch | null) => void;
  isError: boolean;
  onRetry: () => void;
  className?: string;
}

function resolveVisibleBranches(
  role: string | undefined,
  branchAccess: number[] | undefined,
): StudentBranch[] {
  if (role === "master" || !role) {
    return STUDENT_BRANCHES;
  }
  if (role === "admin" || role === "aqsd") {
    const allowed = new Set((branchAccess ?? []).map(String));
    return STUDENT_BRANCHES.filter((branch) => allowed.has(branch));
  }
  return STUDENT_BRANCHES;
}

export function StudentBranchCountCards({
  counts,
  selectedBranch,
  onBranchChange,
  isError,
  onRetry,
  className,
}: StudentBranchCountCardsProps) {
  const { user } = useAuth();
  const visibleBranches = useMemo(
    () => resolveVisibleBranches(user?.role, user?.branchAccess),
    [user?.role, user?.branchAccess],
  );

  const handleSelect = (branch: StudentBranch | null) => {
    if (branch === null) {
      onBranchChange(null);
      return;
    }
    onBranchChange(selectedBranch === branch ? null : branch);
  };

  return (
    <>
      {isError ? (
        <div
          className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          role="alert"
        >
          <span>Student counts could not be loaded. Check the API connection and retry.</span>
          <button type="button" onClick={onRetry} className="font-semibold underline">
            Retry
          </button>
        </div>
      ) : null}
      <div
        className={cn(
          "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4",
          className,
        )}
      >
        <StatCountCard
          label="Total students"
          count={counts?.totalAllBranches}
          isLoading={counts === undefined && !isError}
          active={selectedBranch === null}
          tone="blue"
          onClick={() => handleSelect(null)}
        />

        {visibleBranches.map((branch) => (
          <StatCountCard
            key={branch}
            label={`Branch ${branch}`}
            count={counts ? (counts.byBranch[branch] ?? 0) : undefined}
            isLoading={counts === undefined && !isError}
            active={selectedBranch === branch}
            tone={BRANCH_TONES[branch]}
            onClick={() => handleSelect(branch)}
          />
        ))}
      </div>
    </>
  );
}
