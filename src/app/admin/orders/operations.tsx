import { Download, type LucideIcon } from "lucide-react";
import s from "./operations.module.css";

type Choice = { label: string; count: number; icon: LucideIcon; active: boolean; choose: () => void };
export function Queues({ choices, label }: { choices: Choice[]; label: string }) {
  return (
    <div className={s.queues} role="group" aria-label={label}>
      {choices.map(({ label, count, icon: Icon, active, choose }) => (
        <button key={label} type="button" aria-pressed={active} onClick={choose}>
          <Icon size={18} aria-hidden />
          <strong>{count.toLocaleString("en-US")}</strong>
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

type Cell = number | string | null;
// Quote every field and neutralize formulas when a spreadsheet opens the file.
function formatCell(cell: Cell) {
  const value = String(cell ?? "");
  return '"' + (/^[\s]*[=+@-]/.test(value) ? "'" : "") + value.replace(/"/g, '""') + '"';
}
export function Csv({
  name,
  rows,
  disabled,
}: {
  name: string;
  rows: () => Cell[][];
  disabled: boolean;
}) {
  function download() {
    const csv = rows()
      .map((row) => row.map(formatCell).join(","))
      .join("\r\n");
    const a = document.createElement("a");
    const date = new Date(Date.now() + 10800000).toISOString().slice(0, 10);
    a.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    a.download = "gobsan-" + name + "-" + date + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  return (
    <button type="button" className="a-btn" disabled={disabled} onClick={download}>
      <Download size={16} /> Export CSV
    </button>
  );
}
