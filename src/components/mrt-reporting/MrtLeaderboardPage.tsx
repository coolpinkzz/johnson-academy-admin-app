"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getMrtReportingRecords, reportingErrorMessage } from "@/services/mrtReporting";
import type {
  MrtFilterOptions,
  MrtRecordSortField,
  MrtRecordStatus,
  MrtReportingRecord,
} from "@/types/mrtReporting";
import { formatScore, formatSubmittedAt, monthLabel, mrtStatusLabel } from "./format";
import { toDashboardParams, type MrtFilterValues } from "./MrtFilters";
import { MrtPrintHeading, MrtPrintTable } from "./MrtPrintTable";
import { MrtRecordsTable } from "./MrtRecordsTable";

const PAGE_SIZE = 20;

type MrtPrintSnapshot = {
  records: MrtReportingRecord[];
  description: string;
};

export function MrtLeaderboardPage({
  filters,
  filterOptions,
  printHandlersRef,
}: {
  filters: MrtFilterValues;
  filterOptions?: MrtFilterOptions;
  printHandlersRef: {
    current: {
      prepare: (onPreviewReady: () => void) => void;
      clear: () => void;
    } | null;
  };
}) {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | MrtRecordStatus>("");
  const [sortBy, setSortBy] = useState<MrtRecordSortField>("month");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [printSnapshot, setPrintSnapshot] = useState<MrtPrintSnapshot | null>(null);
  const [isPreparingPrint, setIsPreparingPrint] = useState(false);
  const [printError, setPrintError] = useState<string>();
  const isPreparingPrintRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [filters, search, status, sortBy, sortOrder]);

  const recordParams = useMemo(() => toDashboardParams(filters), [filters]);

  const recordsQuery = useQuery({
    queryKey: ["mrt-reporting", "records", recordParams, search, status, sortBy, sortOrder, page],
    queryFn: () =>
      getMrtReportingRecords({
        ...recordParams,
        ...(search ? { search } : {}),
        ...(status ? { status } : {}),
        sortBy,
        sortOrder,
        page,
        limit: PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
  });

  const onSort = (field: MrtRecordSortField) => {
    if (sortBy === field) {
      setSortOrder((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortBy(field);
    setSortOrder(field === "studentName" || field === "month" ? "asc" : "desc");
  };

  const printAllRecords = useCallback(async (onPreviewReady: () => void) => {
    if (isPreparingPrintRef.current) return;
    isPreparingPrintRef.current = true;
    setIsPreparingPrint(true);
    setPrintError(undefined);
    const currentSearch = searchInput.trim();
    const printFilters = [
      filters.month ? `Month: ${monthLabel(filters.month)}` : null,
      filters.branch
        ? `Branch: ${filterOptions?.branches.find((option) => option.branch === filters.branch)?.branchName ?? filters.branch}`
        : null,
      filters.teacherId
        ? `Teacher: ${filterOptions?.teachers.find((option) => option.teacherId === filters.teacherId)?.teacherName ?? filters.teacherId}`
        : null,
      filters.instrument ? `Instrument: ${filters.instrument}` : null,
      currentSearch ? `Search: ${currentSearch}` : null,
      status ? `Status: ${status}` : null,
    ]
      .filter((item): item is string => item !== null)
      .join(" · ");
    const params = {
      ...recordParams,
      ...(currentSearch ? { search: currentSearch } : {}),
      ...(status ? { status } : {}),
      sortBy,
      sortOrder,
      limit: PAGE_SIZE,
    };

    try {
      const firstPage = await getMrtReportingRecords({ ...params, page: 1 });
      if (!Number.isInteger(firstPage.totalResults) || firstPage.totalResults < 0) {
        throw new Error("The report service returned an invalid record count. Please try again.");
      }
      const expectedPages = Math.ceil(firstPage.totalResults / PAGE_SIZE);
      if (
        firstPage.page !== 1 ||
        firstPage.totalPages !== expectedPages ||
        firstPage.results.length !== Math.min(PAGE_SIZE, firstPage.totalResults)
      ) {
        throw new Error("The report service returned an incomplete first page. Please try again.");
      }
      const allRecords = [...firstPage.results];

      for (let firstPageInBatch = 2; firstPageInBatch <= firstPage.totalPages; firstPageInBatch += 5) {
        const pageNumbers = Array.from(
          { length: Math.min(5, firstPage.totalPages - firstPageInBatch + 1) },
          (_, index) => firstPageInBatch + index,
        );
        const pages = await Promise.all(
          pageNumbers.map((pageNumber) =>
            getMrtReportingRecords({ ...params, page: pageNumber }),
          ),
        );
        if (
          pages.some(
            (result, index) =>
              result.page !== pageNumbers[index] ||
              result.totalPages !== firstPage.totalPages ||
              result.totalResults !== firstPage.totalResults ||
              result.results.length !==
                Math.min(PAGE_SIZE, firstPage.totalResults - (result.page - 1) * PAGE_SIZE),
          )
        ) {
          throw new Error("The report data changed while preparing the printout. Please try again.");
        }
        pages.forEach((result) => allRecords.push(...result.results));
      }

      const uniqueRecordKeys = new Set(
        allRecords.map(
          (record) =>
            JSON.stringify([record.studentId, record.classId, record.courseId, record.month]),
        ),
      );
      if (
        allRecords.length !== firstPage.totalResults ||
        uniqueRecordKeys.size !== firstPage.totalResults
      ) {
        throw new Error("Could not retrieve every matching report. Please try again.");
      }

      setPrintSnapshot({
        records: allRecords,
        description: `${allRecords.length} matching records${printFilters ? ` · ${printFilters}` : ""}. Sorted by ${sortBy} (${sortOrder}).`,
      });
      isPreparingPrintRef.current = false;
      setIsPreparingPrint(false);
      onPreviewReady();
    } catch (error) {
      isPreparingPrintRef.current = false;
      setIsPreparingPrint(false);
      setPrintError(
        error instanceof Error
          ? error.message
          : reportingErrorMessage(error, "Unable to prepare all MRT records for printing."),
      );
    }
  }, [filterOptions, filters, recordParams, searchInput, sortBy, sortOrder, status]);

  const clearPrintRecords = useCallback(() => {
    setPrintSnapshot(null);
    setPrintError(undefined);
  }, []);

  const handlePrintAll = useCallback((onPreviewReady: () => void) => {
    void printAllRecords(onPreviewReady);
  }, [printAllRecords]);

  useEffect(() => {
    printHandlersRef.current = { prepare: handlePrintAll, clear: clearPrintRecords };
    return () => {
      if (printHandlersRef.current?.prepare === handlePrintAll) printHandlersRef.current = null;
    };
  }, [clearPrintRecords, handlePrintAll, printHandlersRef]);

  return (
    <>
    <div className="mrt-screen-only">
      {printError ? (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {printError}
        </p>
      ) : null}
      {isPreparingPrint ? (
        <p className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800" role="status">
          Loading every matching record for the printout…
        </p>
      ) : null}
      <MrtRecordsTable
        records={recordsQuery.data?.results ?? []}
        page={recordsQuery.data?.page ?? page}
        totalPages={recordsQuery.data?.totalPages ?? 0}
        totalResults={recordsQuery.data?.totalResults ?? 0}
        isLoading={recordsQuery.isLoading || recordsQuery.isFetching}
        isError={recordsQuery.isError}
        errorMessage={reportingErrorMessage(recordsQuery.error, "Unable to load MRT records.")}
        search={searchInput}
        status={status}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSearch={setSearchInput}
        onStatus={setStatus}
        onSort={onSort}
        onPage={setPage}
      />
    </div>
      {printSnapshot !== null ? (
        <div className="mrt-print-only mrt-print-root">
          <div className="mrt-print-content">
            <MrtPrintHeading
              title="MRT Dashboard — Detailed records"
              description={printSnapshot.description}
            />
            <MrtPrintTable
              title="All detailed reports"
              rows={printSnapshot.records}
              columns={[
                { header: "Student", render: (record) => record.studentName },
                { header: "Roll no.", render: (record) => record.rollNumber ?? "—" },
                { header: "Branch", render: (record) => record.branchName },
                { header: "Teacher", render: (record) => record.teachers.map((teacher) => teacher.teacherName).join(", ") || "Unassigned" },
                { header: "Class", render: (record) => record.className },
                { header: "Course", render: (record) => record.courseName },
                { header: "Instrument", render: (record) => record.instrument },
                { header: "Month", render: (record) => record.monthLabel },
                {
                  header: "Status",
                  render: (record) => {
                    const label = mrtStatusLabel(record.status, record.isAbsent);
                    return (
                      <span className={`mrt-print-status mrt-print-status-${label.toLowerCase()}`}>
                        {label}
                      </span>
                    );
                  },
                },
                { header: "Total score", render: (record) => record.totalScore == null ? "—" : formatScore(record.totalScore, 30) },
                { header: "Average score", render: (record) => record.averageScore == null ? "—" : formatScore(record.averageScore, 5) },
                { header: "Submitted at", render: (record) => formatSubmittedAt(record.submittedAt) },
              ]}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
