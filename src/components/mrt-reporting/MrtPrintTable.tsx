import type { ReactNode } from "react";

export interface MrtPrintColumn<T> {
  header: string;
  render: (row: T) => ReactNode;
}

export function MrtPrintHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <header className="mrt-print-heading">
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  );
}

export function MrtPrintTable<T>({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: MrtPrintColumn<T>[];
  rows: T[];
}) {
  return (
    <section
      className="mrt-print-section"
      data-print-row-count={rows.length}
      data-print-column-count={columns.length}
    >
      <h2>
        {title} ({rows.length} rows)
      </h2>
      <table className="mrt-print-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.header} scope="col">
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {columns.map((column) => (
                  <td key={column.header}>{column.render(row)}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={columns.length}>No records match the selected filters.</td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}
