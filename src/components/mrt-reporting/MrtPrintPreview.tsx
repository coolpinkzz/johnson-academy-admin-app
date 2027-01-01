"use client";

import type { Dispatch, SetStateAction } from "react";
import { Printer, X } from "lucide-react";

export type MrtPrintSettings = {
  paperSize: "A4" | "Letter" | "Legal";
  orientation: "landscape" | "portrait";
  scale: "fit-width" | "fit-page" | "custom";
  customScale: number;
  margins: "normal" | "narrow" | "wide";
  printBackgrounds: boolean;
};

export const defaultMrtPrintSettings: MrtPrintSettings = {
  paperSize: "A4",
  orientation: "landscape",
  scale: "fit-width",
  customScale: 100,
  margins: "normal",
  printBackgrounds: true,
};

const marginSize: Record<MrtPrintSettings["margins"], number> = {
  normal: 0.5,
  narrow: 0.25,
  wide: 0.75,
};

const paperSizeInches: Record<MrtPrintSettings["paperSize"], [number, number]> = {
  A4: [8.27, 11.69],
  Letter: [8.5, 11],
  Legal: [8.5, 14],
};

export function getMrtPrintPageStyle(settings: MrtPrintSettings) {
  const [shortSide, longSide] = paperSizeInches[settings.paperSize];
  const [width, height] =
    settings.orientation === "landscape" ? [longSide, shortSide] : [shortSide, longSide];
  const margin = marginSize[settings.margins];

  return {
    pageWidth: `${width}in`,
    pageHeight: `${height}in`,
    contentWidth: `${width - margin * 2}in`,
    contentHeight: `${height - margin * 2}in`,
    margin: `${margin}in`,
  };
}

export function getMrtPrintScale(settings: MrtPrintSettings, fitPageScale: number): number {
  if (settings.scale === "fit-page") return fitPageScale;
  if (settings.scale === "custom") return settings.customScale / 100;
  return 1;
}

function SettingField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="mrt-print-preview-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

const selectClass =
  "mt-1 h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900";

export function MrtPrintPreview({
  reportName,
  pageCount,
  settings,
  onSettingsChange,
  onClose,
  onPrint,
}: {
  reportName: string;
  pageCount: number;
  settings: MrtPrintSettings;
  onSettingsChange: Dispatch<SetStateAction<MrtPrintSettings>>;
  onClose: () => void;
  onPrint: () => void;
}) {
  const update = (patch: Partial<MrtPrintSettings>) =>
    onSettingsChange((current) => ({ ...current, ...patch }));

  return (
    <>
      <header className="mrt-print-preview-toolbar print:hidden">
        <div>
          <h2 id="mrt-print-preview-title">Print settings</h2>
          <p>
            {reportName} · All matching rows and columns · ~{pageCount}{" "}
            {pageCount === 1 ? "page" : "pages"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClose} className="mrt-print-preview-toolbar-button">
            Cancel
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="mrt-print-preview-toolbar-button mrt-print-preview-print-button"
          >
            <Printer className="h-4 w-4" aria-hidden />
            Print / Save as PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close print preview"
            className="mrt-print-preview-close"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </header>

      <aside className="mrt-print-preview-settings print:hidden" aria-label="Print options">
        <SettingField label="Print">
          <select className={selectClass} value="current" disabled>
            <option value="current">Current report</option>
          </select>
        </SettingField>

        <SettingField label="Paper size">
          <select
            className={selectClass}
            value={settings.paperSize}
            onChange={(event) =>
              update({ paperSize: event.target.value as MrtPrintSettings["paperSize"] })
            }
          >
            <option value="A4">A4</option>
            <option value="Letter">Letter (8.5 × 11 in)</option>
            <option value="Legal">Legal (8.5 × 14 in)</option>
          </select>
        </SettingField>

        <fieldset className="mrt-print-preview-field">
          <legend>Page orientation</legend>
          <div className="mt-2 flex gap-5">
            {(["landscape", "portrait"] as const).map((orientation) => (
              <label key={orientation} className="inline-flex items-center gap-2 text-sm text-gray-800">
                <input
                  type="radio"
                  name="mrt-print-orientation"
                  value={orientation}
                  checked={settings.orientation === orientation}
                  onChange={() => update({ orientation })}
                />
                {orientation === "landscape" ? "Landscape" : "Portrait"}
              </label>
            ))}
          </div>
        </fieldset>

        <SettingField label="Scale">
          <select
            className={selectClass}
            value={settings.scale}
            onChange={(event) => update({ scale: event.target.value as MrtPrintSettings["scale"] })}
          >
            <option value="fit-width">Fit to width</option>
            <option value="fit-page">Fit to page</option>
            <option value="custom">Custom</option>
          </select>
        </SettingField>
        {settings.scale === "custom" ? (
          <SettingField label={`Custom scale (${settings.customScale}%)`}>
            <input
              type="range"
              min="50"
              max="100"
              step="5"
              value={settings.customScale}
              onChange={(event) => update({ customScale: Number(event.target.value) })}
              className="mt-3 w-full"
            />
          </SettingField>
        ) : null}

        <SettingField label="Margins">
          <select
            className={selectClass}
            value={settings.margins}
            onChange={(event) =>
              update({ margins: event.target.value as MrtPrintSettings["margins"] })
            }
          >
            <option value="normal">Normal</option>
            <option value="narrow">Narrow</option>
            <option value="wide">Wide</option>
          </select>
        </SettingField>

        <label className="mt-1 inline-flex items-center gap-2 text-sm text-gray-800">
          <input
            type="checkbox"
            checked={settings.printBackgrounds}
            onChange={(event) => update({ printBackgrounds: event.target.checked })}
          />
          Print background colours
        </label>

        <div className="mrt-print-preview-note">
          <p>Page breaks are automatic. Rows stay together and table headings repeat on later pages.</p>
          <p>Long reports continue over as many pages as needed.</p>
        </div>
      </aside>
    </>
  );
}
