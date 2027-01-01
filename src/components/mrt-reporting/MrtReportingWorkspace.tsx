"use client";

import { keepPreviousData, useIsFetching, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { getMrtReportingDashboard, reportingErrorMessage } from "@/services/mrtReporting";
import {
  emptyMrtFilters,
  MrtFilters,
  toFilterOptionParams,
  type MrtFilterValues,
} from "./MrtFilters";
import { MrtDashboard } from "./MrtDashboard";
import { MrtInspectionReport } from "./MrtInspectionReport";
import { MrtLeaderboardPage } from "./MrtLeaderboardPage";
import {
  defaultMrtPrintSettings,
  getMrtPrintPageStyle,
  getMrtPrintScale,
  MrtPrintPreview,
} from "./MrtPrintPreview";

type MrtView = "overview" | "analysis" | "records";
type MrtRecordsPrintHandlers = {
  prepare: (onPreviewReady: () => void) => void;
  clear: () => void;
};

const views: { id: MrtView; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "analysis", label: "Teacher Inspection" },
  { id: "records", label: "Detailed records" },
];

export function MrtReportingWorkspace({ initialView = "overview" }: { initialView?: MrtView }) {
  const [filters, setFilters] = useState<MrtFilterValues>(emptyMrtFilters);
  const [activeView, setActiveView] = useState<MrtView>(initialView);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [printSettings, setPrintSettings] = useState(defaultMrtPrintSettings);
  const [fitPageScale, setFitPageScale] = useState(1);
  const [previewPaperScale, setPreviewPaperScale] = useState(1);
  const [previewPageCount, setPreviewPageCount] = useState(1);
  const recordsPrintHandlers = useRef<MrtRecordsPrintHandlers | null>(null);
  const queryClient = useQueryClient();
  const optionsParams = toFilterOptionParams(filters);
  const pageStyle = useMemo(() => getMrtPrintPageStyle(printSettings), [printSettings]);
  const printScale = getMrtPrintScale(printSettings, fitPageScale);
  const optionsQuery = useQuery({
    queryKey: ["mrt-reporting", "dashboard", optionsParams],
    queryFn: () => getMrtReportingDashboard(optionsParams),
    placeholderData: keepPreviousData,
  });
  const isFetching = useIsFetching({ queryKey: ["mrt-reporting"] }) > 0;

  useEffect(() => {
    if (!isPrintPreviewOpen) return;
    const updatePreviewScale = () => {
      const pageWidth = Number.parseFloat(pageStyle.pageWidth) * 96;
      const pageHeight = Number.parseFloat(pageStyle.pageHeight) * 96;
      const availableWidth = Math.max(220, window.innerWidth - 360 - 48);
      const availableHeight = Math.max(180, window.innerHeight - 56 - 48);
      const scale = Math.min(1, availableWidth / pageWidth, availableHeight / pageHeight);
      setPreviewPaperScale(Number(scale.toFixed(3)));
    };

    updatePreviewScale();
    window.addEventListener("resize", updatePreviewScale);
    return () => window.removeEventListener("resize", updatePreviewScale);
  }, [isPrintPreviewOpen, pageStyle.pageHeight, pageStyle.pageWidth]);

  useEffect(() => {
    if (!isPrintPreviewOpen || printSettings.scale !== "fit-page") return;
    const root = document.querySelector<HTMLElement>(
      ".mrt-print-preview-open .mrt-print-root",
    );
    const content = root?.querySelector<HTMLElement>(".mrt-print-content");
    if (!root || !content) return;

    const pageWidth = Number.parseFloat(pageStyle.pageWidth) * 96;
    const contentWidth = Number.parseFloat(pageStyle.contentWidth) * 96;
    const contentHeight = Number.parseFloat(pageStyle.contentHeight) * 96;
    const widthScale = contentWidth / Math.max(content.scrollWidth, 1);
    const heightScale = contentHeight / Math.max(content.scrollHeight, 1);
    const scale = Math.min(1, widthScale, heightScale, pageWidth / Math.max(root.scrollWidth, 1));
    setFitPageScale(Math.max(0.4, Number(scale.toFixed(2))));
  }, [isPrintPreviewOpen, pageStyle, printSettings.scale]);

  useEffect(() => {
    if (!isPrintPreviewOpen) return;
    const frame = window.requestAnimationFrame(() => {
      const root = document.querySelector<HTMLElement>(
        ".mrt-print-preview-open .mrt-print-root",
      );
      if (!root) return;
      const pageHeight = Number.parseFloat(pageStyle.pageHeight) * 96 * previewPaperScale;
      const estimatedPages = Math.max(
        1,
        Math.ceil(root.getBoundingClientRect().height / Math.max(pageHeight, 1)),
      );
      setPreviewPageCount(estimatedPages);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [activeView, isPrintPreviewOpen, pageStyle.pageHeight, previewPaperScale, printScale]);

  const closePrintPreview = () => {
    setIsPrintPreviewOpen(false);
    recordsPrintHandlers.current?.clear();
  };

  return (
    <div
      className={`mrt-reporting-workspace flex min-h-full flex-col ${
        isPrintPreviewOpen ? "mrt-print-preview-open" : ""
      }`}
      role={isPrintPreviewOpen ? "dialog" : undefined}
      aria-modal={isPrintPreviewOpen || undefined}
      aria-label={isPrintPreviewOpen ? "MRT print preview" : undefined}
      style={
        {
          "--mrt-page-width": pageStyle.pageWidth,
          "--mrt-page-height": pageStyle.pageHeight,
          "--mrt-page-height-px": `${Number.parseFloat(pageStyle.pageHeight) * 96}px`,
          "--mrt-content-width": pageStyle.contentWidth,
          "--mrt-content-height": pageStyle.contentHeight,
          "--mrt-page-margin": pageStyle.margin,
          "--mrt-print-scale": printScale,
          "--mrt-preview-paper-scale": previewPaperScale,
        } as React.CSSProperties
      }
    >
      <style>{`@media print { @page { size: ${printSettings.paperSize} ${printSettings.orientation}; margin: ${pageStyle.margin}; } ${
        printSettings.printBackgrounds
          ? ".mrt-print-root, .mrt-print-root * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }"
          : ".mrt-print-root, .mrt-print-root * { -webkit-print-color-adjust: economy !important; print-color-adjust: economy !important; }"
      } }`}</style>
      {isPrintPreviewOpen ? (
        <MrtPrintPreview
          reportName={views.find((view) => view.id === activeView)?.label ?? "MRT report"}
          pageCount={previewPageCount}
          settings={printSettings}
          onSettingsChange={setPrintSettings}
          onClose={closePrintPreview}
          onPrint={() => window.print()}
        />
      ) : null}
      <header className="flex min-h-16 items-center border-b bg-white px-4 py-3 sm:px-6 print:hidden">
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-gray-900">MRT Dashboard</h1>
            <p className="text-sm text-gray-600">Overview, analysis, and student-level reports</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void queryClient.invalidateQueries({ queryKey: ["mrt-reporting"] })}
              disabled={isFetching}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 space-y-5 bg-gray-50 p-4 sm:p-6 print:space-y-4 print:bg-white print:p-0">
        <div className="mrt-screen-only print:hidden">
          <MrtFilters
            values={filters}
            options={optionsQuery.data?.options}
            errorMessage={
              optionsQuery.isError
                ? reportingErrorMessage(optionsQuery.error, "Unable to load MRT report filters.")
                : undefined
            }
            onChange={setFilters}
            onReset={() => setFilters(emptyMrtFilters())}
            onPrint={() => {
              if (activeView === "records") {
                recordsPrintHandlers.current?.prepare(() => setIsPrintPreviewOpen(true));
              } else {
                setIsPrintPreviewOpen(true);
              }
            }}
            printDisabled={isFetching}
          />
          <div className="mt-5 border-b border-gray-200">
            <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="MRT reporting views">
              {views.map((view) => (
                <button
                  key={view.id}
                  id={`mrt-tab-${view.id}`}
                  type="button"
                  role="tab"
                  aria-selected={activeView === view.id}
                  aria-controls={`mrt-panel-${view.id}`}
                  onClick={() => setActiveView(view.id)}
                  className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium ${
                    activeView === view.id
                      ? "border-blue-700 text-blue-700"
                      : "border-transparent text-gray-600 hover:border-gray-300 hover:text-gray-900"
                  }`}
                >
                  {view.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <section
          id="mrt-panel-overview"
          role="tabpanel"
          aria-labelledby="mrt-tab-overview"
          tabIndex={0}
          hidden={activeView !== "overview"}
          className="space-y-5"
        >
          {activeView === "overview" ? (
            <>
            <div className="mrt-screen-only">
              <h2 className="text-lg font-semibold text-gray-900">Overview</h2>
              <p className="text-sm text-gray-600">Monthly completion totals and sortable performance tables.</p>
            </div>
            <MrtDashboard filters={filters} />
            </>
          ) : null}
        </section>

        <section
          id="mrt-panel-analysis"
          role="tabpanel"
          aria-labelledby="mrt-tab-analysis"
          tabIndex={0}
          hidden={activeView !== "analysis"}
          className="space-y-5"
        >
          {activeView === "analysis" ? (
            <>
            <div className="mrt-screen-only">
              <h2 className="text-lg font-semibold text-gray-900">Teacher Inspection</h2>
              <p className="text-sm text-gray-600">Teacher MRT submission regularity, timing, trends, and detailed comparisons.</p>
            </div>
            <MrtInspectionReport filters={filters} />
            </>
          ) : null}
        </section>

        <section
          id="mrt-panel-records"
          role="tabpanel"
          aria-labelledby="mrt-tab-records"
          tabIndex={0}
          hidden={activeView !== "records"}
          className="space-y-5"
        >
          {activeView === "records" ? (
            <>
            <div className="mrt-screen-only">
              <h2 className="text-lg font-semibold text-gray-900">Detailed records</h2>
              <p className="text-sm text-gray-600">Search, sort, and review each student report.</p>
            </div>
            <MrtLeaderboardPage
              filters={filters}
              filterOptions={optionsQuery.data?.options}
              printHandlersRef={recordsPrintHandlers}
            />
            </>
          ) : null}
        </section>
      </main>
    </div>
  );
}
