"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { FeeProfileStatus } from "@/lib/fees";
import {
  isAccountStatusFilter,
  isFeeProfileStatus,
  type AccountStatusFilter,
} from "@/lib/student-filters";
import { STUDENT_BRANCHES, type StudentBranch } from "@/services/student";

const BRANCH_KEY = "branch";
const STATUS_KEY = "status";
const FEE_KEY = "fee";

/**
 * Branch / account status / fee status filters of the student list, kept in the URL
 * so a filtered view survives a refresh, the back button and can be shared.
 * Invalid values in the URL fall back to "no filter".
 */
export function useStudentFilters() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const branchParam = searchParams.get(BRANCH_KEY);
  const statusParam = searchParams.get(STATUS_KEY);
  const feeParam = searchParams.get(FEE_KEY);

  const branch = useMemo<StudentBranch | null>(
    () => STUDENT_BRANCHES.find((value) => value === branchParam) ?? null,
    [branchParam],
  );
  const accountStatus: AccountStatusFilter = isAccountStatusFilter(statusParam)
    ? statusParam
    : "all";
  const feeStatus: FeeProfileStatus | null = isFeeProfileStatus(feeParam)
    ? feeParam
    : null;

  const update = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      Object.entries(changes).forEach(([key, value]) => {
        if (value == null) next.delete(key);
        else next.set(key, value);
      });
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  const setBranch = useCallback(
    (value: StudentBranch | null) => update({ [BRANCH_KEY]: value }),
    [update],
  );
  const setAccountStatus = useCallback(
    (value: AccountStatusFilter) =>
      update({ [STATUS_KEY]: value === "all" ? null : value }),
    [update],
  );
  const setFeeStatus = useCallback(
    (value: FeeProfileStatus | null) => update({ [FEE_KEY]: value }),
    [update],
  );
  const clearFilters = useCallback(
    () => update({ [BRANCH_KEY]: null, [STATUS_KEY]: null, [FEE_KEY]: null }),
    [update],
  );

  return {
    branch,
    accountStatus,
    feeStatus,
    setBranch,
    setAccountStatus,
    setFeeStatus,
    clearFilters,
  };
}
