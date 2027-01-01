"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import { DeleteConfirmation } from "@/components/modal/ConfirmationDialog";
import { useModalContext } from "@/contexts/ModalContext";
import { UserResponse } from "@/types/user";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Trash2, Eye } from "lucide-react";
import React, { Suspense, useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { User } from "@/types/user";
import {
  deleteStudent,
  searchStudents,
  useStudentCounts,
  useStudentsInfiniteQuery,
  STUDENT_BRANCHES,
} from "@/services/student";
import { StudentForm } from "@/components/modal";
import { AddStudentStepper } from "@/components/modal/AddStudentStepper";
import { canManageStudentFees } from "@/lib/rbac";
import { StudentBranchCountCards } from "@/components/StudentBranchCountCards";
import { StudentEnrolledClasses } from "@/components/StudentEnrolledClasses";
import { useAuth } from "@/services/auth";
import Image from "next/image";
import avatarImage from "@/assets/avatar.png";
import { PAGE_SIZE } from "@/constant";
import { toast } from "react-toastify";
import { StudentFilters } from "@/components/students/StudentFilters";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useStudentFilters } from "@/hooks/use-student-filters";
import { getApiErrorMessage } from "@/lib/api-error";
import {
  ACCOUNT_STATUS_LABELS,
  FEE_PROFILE_STATUS_LABELS,
  FEE_PROFILE_STATUS_STYLES,
  accountStatusToIsActive,
} from "@/lib/student-filters";

const StudentsPageContent = () => {
  const { openModal, closeModal } = useModalContext();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const {
    branch: selectedBranch,
    accountStatus: statusFilter,
    feeStatus: feeStatusParam,
    setBranch: setSelectedBranch,
    setAccountStatus: setStatusFilter,
    setFeeStatus,
    clearFilters,
  } = useStudentFilters();
  const canFilterByFee = canManageStudentFees(currentUser?.role);
  const feeStatusFilter = canFilterByFee ? feeStatusParam : null;
  const isActiveFilter = accountStatusToIsActive(statusFilter);
  // Search + counts + list all follow the debounced text so they stay in sync.
  const debouncedSearch = useDebouncedValue(searchQuery, 300);
  const activeSearch = debouncedSearch.trim();
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const allowedBranches = useMemo(() => {
    if (currentUser?.role === "admin" || currentUser?.role === "aqsd") {
      const allowed = new Set((currentUser.branchAccess ?? []).map(String));
      return STUDENT_BRANCHES.filter((branch) => allowed.has(branch));
    }
    return STUDENT_BRANCHES;
  }, [currentUser?.role, currentUser?.branchAccess]);

  useEffect(() => {
    if (selectedBranch && !allowedBranches.includes(selectedBranch)) {
      setSelectedBranch(null);
    }
  }, [allowedBranches, selectedBranch, setSelectedBranch]);

  // Paginated list (when not searching)
  const {
    data: infiniteData,
    isLoading: isLoadingList,
    error: listError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch: refetchList,
  } = useStudentsInfiniteQuery({
    enabled: !activeSearch,
    pageSize: PAGE_SIZE,
    ...(selectedBranch ? { branch: selectedBranch } : {}),
    ...(isActiveFilter != null ? { isActive: isActiveFilter } : {}),
    ...(feeStatusFilter ? { feeStatus: feeStatusFilter } : {}),
  });

  const {
    data: counts,
    isError: isCountsError,
    refetch: refetchStudentCounts,
  } = useStudentCounts({
    search: activeSearch,
    ...(selectedBranch ? { branch: selectedBranch } : {}),
    ...(isActiveFilter != null ? { isActive: isActiveFilter } : {}),
    ...(feeStatusFilter ? { feeStatus: feeStatusFilter } : {}),
  });

  // Search (when search query is set)
  const {
    data: searchData,
    isLoading: isSearching,
    error: searchError,
    refetch: refetchSearch,
  } = useQuery<UserResponse>({
    queryKey: [
      "students",
      "search",
      activeSearch,
      selectedBranch ?? null,
      isActiveFilter ?? null,
      feeStatusFilter ?? null,
    ],
    queryFn: () =>
      searchStudents(activeSearch, {
        ...(selectedBranch ? { branch: selectedBranch } : {}),
        ...(isActiveFilter != null ? { isActive: isActiveFilter } : {}),
        ...(feeStatusFilter ? { feeStatus: feeStatusFilter } : {}),
      }),
    enabled: activeSearch.length > 0,
  });

  const isSearchMode = activeSearch.length > 0;
  const refetchStudents = isSearchMode ? refetchSearch : refetchList;
  const students: UserResponse | undefined = isSearchMode
    ? searchData
    : infiniteData
      ? {
          results: infiniteData.pages.flatMap((p) => p.results),
          page: infiniteData.pages[infiniteData.pages.length - 1]?.page ?? 1,
          limit: PAGE_SIZE,
          totalPages: infiniteData.pages[0]?.totalPages ?? 0,
          totalResults: infiniteData.pages[0]?.totalResults ?? 0,
        }
      : undefined;
  const isLoading = isSearchMode ? isSearching : isLoadingList;
  const error = isSearchMode ? searchError : listError;

  const filteredResultCount = isSearchMode
    ? searchData?.totalResults
    : infiniteData?.pages?.[0]?.totalResults;

  const activeFilterLabels = [
    selectedBranch ? `Branch ${selectedBranch}` : null,
    statusFilter !== "all" ? `${ACCOUNT_STATUS_LABELS[statusFilter]} accounts` : null,
    feeStatusFilter ? FEE_PROFILE_STATUS_LABELS[feeStatusFilter] : null,
  ].filter((label): label is string => label !== null);
  const hasActiveFilters = activeFilterLabels.length > 0;

  // Infinite scroll: fetch next page when sentinel is in view
  useEffect(() => {
    if (isSearchMode || !hasNextPage || isFetchingNextPage) return;
    const el = loadMoreRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) fetchNextPage();
      },
      { rootMargin: "100px", threshold: 0.1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isSearchMode, hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Delete user function
  const deleteUser = async (userId: string) => {
    try {
      setIsDeleting(userId);
      await deleteStudent(userId);
      closeModal();
      queryClient.invalidateQueries({ queryKey: ["students"] });
      toast.success("Student deleted successfully");
    } catch (error) {
      console.error("Error deleting user:", error);
      toast.error("Failed to delete student. Please try again.");
    } finally {
      setIsDeleting(null);
    }
  };

  // Handle delete button click
  const handleDeleteClick = (student: User) => {
    console.log({ student });
    openModal({
      title: "Confirm Deletion",
      content: (
        <DeleteConfirmation
          title="Delete Student"
          message={`Are you sure you want to delete "${student.name}"? This action cannot be undone.`}
          itemName={student.name}
          onConfirm={() => deleteUser(student.id)}
          onCancel={() => closeModal()}
        />
      ),
      size: "sm",
      closeOnOverlayClick: false,
      closeOnEscape: false,
      showCloseButton: false,
    });
  };

  // Handle edit button click
  const handleEditClick = (student: User) => {
    // TODO: Implement edit functionality
    console.log("Edit student:", student);
  };

  // Handle view button click
  const handleViewClick = (student: User) => {
    router.push(`/dashboard/students/${student.id}`);
  };

  // Handle search input change
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  };

  // Handle search clear
  const handleClearSearch = () => {
    setSearchQuery("");
  };

  return (
    <ProtectedRoute>
      <div className="flex flex-col h-full">
        {/* Top Header */}
        <header className="flex h-16 items-center gap-2 border-b px-4 bg-white">
          <div className="flex items-center justify-between flex-1 px-4">
            <div>
              <h1 className="text-xl font-semibold text-gray-900">Students</h1>
              <p className="text-sm text-gray-600">
                Manage student information and enrollment
              </p>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={() => {
                  const enrollInOneFlow = canManageStudentFees(currentUser?.role);
                  openModal({
                    title: enrollInOneFlow ? "New student" : "Add Student",
                    content: enrollInOneFlow ? (
                      <AddStudentStepper />
                    ) : (
                      <StudentForm type="student" />
                    ),
                    size: enrollInOneFlow ? "desktop" : "lg",
                  });
                }}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Add Student
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-auto p-6 bg-gray-50">
          <StudentBranchCountCards
            counts={counts}
            selectedBranch={selectedBranch}
            onBranchChange={setSelectedBranch}
            isError={isCountsError}
            onRetry={() => {
              void refetchStudentCounts();
            }}
            className="mb-6"
          />

          {/* Search */}
          <div className="bg-white rounded-lg shadow-sm border p-6 mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name or roll number..."
                value={searchQuery}
                onChange={handleSearchChange}
                className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              {searchQuery && (
                <button
                  onClick={handleClearSearch}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  title="Clear search"
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              )}
            </div>
            <StudentFilters
              className="mt-4"
              counts={counts}
              accountStatus={statusFilter}
              onAccountStatusChange={setStatusFilter}
              feeStatus={feeStatusFilter}
              onFeeStatusChange={setFeeStatus}
              showFeeFilter={canFilterByFee}
            />
            {hasActiveFilters || activeSearch ? (
              <p
                className="mt-4 text-sm text-gray-600"
                aria-live="polite"
              >
                Showing{" "}
                <span className="font-semibold">
                  {typeof filteredResultCount === "number"
                    ? filteredResultCount
                    : "…"}{" "}
                  {filteredResultCount === 1 ? "student" : "students"}
                </span>
                {activeFilterLabels.map((label) => (
                  <React.Fragment key={label}>
                    {" · "}
                    <span className="font-semibold">{label}</span>
                  </React.Fragment>
                ))}
                {activeSearch ? (
                  <>
                    {" · "}Searching for:{" "}
                    <span className="font-semibold">{activeSearch}</span>
                  </>
                ) : null}
              </p>
            ) : null}
          </div>

          {/* Students Table */}
          <div className="bg-white rounded-lg shadow-sm border">
            <div className="overflow-x-auto">
              {isLoading ? (
                <div className="p-8 text-center">
                  <div className="inline-flex items-center justify-center w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mb-4"></div>
                  <p className="text-gray-500">Loading students...</p>
                </div>
              ) : error ? (
                <div className="p-8 text-center">
                  <div className="inline-flex items-center justify-center w-12 h-12 bg-red-100 rounded-full mb-4">
                    <svg
                      className="w-6 h-6 text-red-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                  <p className="text-gray-900 font-medium mb-2">
                    Failed to load students
                  </p>
                  <p className="text-gray-500 mb-4">
                    {getApiErrorMessage(
                      error,
                      "Unable to load students data. Please try again.",
                    )}
                  </p>
                  <button
                    onClick={() => void refetchStudents()}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Retry
                  </button>
                </div>
              ) : !students?.results || students.results.length === 0 ? (
                <div className="p-8 text-center">
                  <div className="inline-flex items-center justify-center w-12 h-12 bg-gray-100 rounded-full mb-4">
                    <svg
                      className="w-6 h-6 text-gray-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                      />
                    </svg>
                  </div>
                  <p className="text-gray-900 font-medium mb-2">
                    No students found
                  </p>
                  <p className="text-gray-500 mb-3">
                    {hasActiveFilters || activeSearch
                      ? [
                          "No students match",
                          activeSearch ? `"${activeSearch}"` : null,
                          activeFilterLabels.length > 0
                            ? `with ${activeFilterLabels.join(" · ")}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" ")
                      : "Get started by adding your first student"}
                  </p>
                  {(searchQuery || hasActiveFilters) && (
                    <button
                      onClick={() => {
                        handleClearSearch();
                        clearFilters();
                      }}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              ) : (
                <table className="w-full">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Student
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Roll Number
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Classes
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {students.results.map((student) => {
                      const statusStyle = student.feeProfileStatus
                        ? FEE_PROFILE_STATUS_STYLES[student.feeProfileStatus]
                        : undefined;

                      return (
                        <tr
                          key={student.id}
                          onClick={() => handleViewClick(student)}
                          className={`${statusStyle?.row ?? "hover:bg-gray-50"} cursor-pointer ${student.isActive ? "" : "opacity-60"}`}
                        >
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <div
                                className={`h-10 w-10 rounded-full overflow-hidden shrink-0 ring-2 ring-offset-2 ${statusStyle?.avatar ?? "ring-gray-200"}`}
                                title={student.feeProfileStatus ? FEE_PROFILE_STATUS_LABELS[student.feeProfileStatus] : undefined}
                              >
                                <Image
                                  src={student.profilePicture || avatarImage}
                                  alt={student.name}
                                  width={40}
                                  height={40}
                                  className="h-10 w-10 object-cover"
                                />
                              </div>
                              <div className="ml-4 flex items-center gap-2">
                                <span>{student.name}</span>
                                {!student.isActive ? (
                                  <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-700">
                                    Inactive
                                  </span>
                                ) : null}
                                {statusStyle ? (
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusStyle.badge}`}
                                  >
                                    {student.feeProfileStatus
                                      ? FEE_PROFILE_STATUS_LABELS[
                                          student.feeProfileStatus
                                        ]
                                      : null}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {student.rollNumber || "Not assigned"}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-900">
                            <StudentEnrolledClasses
                              classes={student.enrolledClasses}
                              variant="compact"
                            />
                          </td>

                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                            <div
                              className="flex items-center gap-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() => handleViewClick(student)}
                                className="text-blue-600 hover:text-blue-800 flex items-center gap-1 hover:bg-blue-50 px-2 py-1 rounded transition-colors"
                              >
                                <Eye className="h-4 w-4" />
                                View
                              </button>
                              {/* <button
                                onClick={() => handleEditClick(student)}
                                className="text-green-600 hover:text-green-800 flex items-center gap-1 hover:bg-green-50 px-2 py-1 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                disabled={isDeleting === student.id}
                              >
                                <Edit className="h-4 w-4" />
                                Edit
                              </button> */}
                              <button
                                onClick={() => handleDeleteClick(student)}
                                className="text-red-600 hover:text-red-800 flex items-center gap-1 hover:bg-red-50 px-2 py-1 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                disabled={isDeleting === student.id}
                              >
                                {isDeleting === student.id ? (
                                  <>
                                    <div className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin"></div>
                                    Deleting...
                                  </>
                                ) : (
                                  <>
                                    <Trash2 className="h-4 w-4" />
                                    Delete
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
              {/* Sentinel for infinite scroll (only when not searching and there are results) */}
              {!isSearchMode &&
                students?.results &&
                students.results.length > 0 && (
                  <div ref={loadMoreRef} className="flex justify-center py-4">
                    {isFetchingNextPage && (
                      <div className="flex items-center gap-2 text-gray-500">
                        <div className="w-5 h-5 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
                        <span className="text-sm">
                          Loading more students...
                        </span>
                      </div>
                    )}
                    {!hasNextPage && students.results.length > 0 && (
                      <p className="text-sm text-gray-500">
                        All {students.totalResults} students loaded
                      </p>
                    )}
                  </div>
                )}
            </div>
          </div>
        </main>
      </div>
    </ProtectedRoute>
  );
};

const StudentsPage = () => (
  // useSearchParams (URL-backed filters) needs a Suspense boundary during prerender.
  <Suspense fallback={null}>
    <StudentsPageContent />
  </Suspense>
);

export default StudentsPage;
