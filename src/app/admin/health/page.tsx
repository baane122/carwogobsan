"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, RefreshCw, CircleCheck, TriangleAlert, CircleX, Activity } from "lucide-react";
import { Badge, Header, LoadState, fmtDate, useResource } from "@/components/admin/console";
import { Csv } from "../orders/operations";
import s from "./health.module.css";

type Report = {
  status: string;
  checked_at: string;
  checks: { name: string; status: string; latency: number; message: string }[];
};

const actions: Record<string, [string, string]> = {
  Products: ["Manage products", "/admin/products"],
  Categories: ["Manage catalog", "/admin/products"],
  "Delivery zones": ["Edit coverage", "/admin/delivery"],
  "Order management": ["Review orders", "/admin/orders"],
  "Rider tracking": ["Open dispatch orders", "/admin/orders?status=shipped"],
  "Store settings": ["Review payment settings", "/admin/settings"],
};
const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Mogadishu",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export default function Health() {
  const resource = useResource<Report>("admin/health");
  const report = resource.data;
  const [issues, setIssues] = useState(false);
  const [history, setHistory] = useState<Report[]>([]);
  useEffect(() => {
    if (report)
      setHistory((list) =>
        [report, ...list.filter((r) => r.checked_at !== report.checked_at)].slice(0, 6),
      );
  }, [report]);
  const checks = report?.checks || [];
  const passing = checks.filter((c) => c.status === "ok").length;
  const slowest = Math.max(0, ...checks.map((c) => c.latency));
  const byPriority = [...checks].sort(
    (a, b) =>
      ["error", "warning", "ok"].indexOf(a.status) - ["error", "warning", "ok"].indexOf(b.status) ||
      b.latency - a.latency,
  );
  const csv = () => [
    ["Checked UTC", "Service", "Outcome", "Latency ms", "Details"],
    ...history.flatMap((run) =>
      run.checks.map((c) => [run.checked_at, c.name, c.status, c.latency, c.message]),
    ),
  ];
  return (
    <>
      <Header title="System health" sub="Storefront, payments and dispatch services">
        <div className={s.actions}>
          <Csv name="health" rows={csv} disabled={!history.length || resource.busy} />
          <button className="a-btn primary" disabled={resource.busy} onClick={resource.reload}>
            <RefreshCw className={resource.busy ? "a-spin" : ""} size={16} />
            {resource.busy ? "Checking…" : "Run checks"}
          </button>
        </div>
      </Header>
      {(!report || resource.error) && <LoadState resource={resource} />}
      {report && !resource.error && (
        <>
          <section className={"a-panel " + s.head} aria-live="polite">
            <div
              className={s.ring}
              data-attention={passing !== checks.length}
              style={{
                backgroundImage:
                  "conic-gradient(var(--ring) " +
                  (checks.length ? (100 * passing) / checks.length : 0) +
                  "%, #f1f2ef 0)",
              }}
            >
              <span>
                {passing}/{checks.length}
              </span>
            </div>
            <div>
              <h2>
                {passing === checks.length
                  ? "All checks passed"
                  : checks.length - passing === 1
                    ? "One service needs attention"
                    : checks.length - passing + " services need attention"}
              </h2>
              <p>Checked {fmtDate(report.checked_at)} EAT</p>
            </div>
            <div className={s.peak}>
              <small>Slowest check</small>
              <strong>{slowest.toLocaleString("en-US")} ms</strong>
            </div>
          </section>
          <section className="a-panel" aria-busy={resource.busy}>
            <div className="a-tools">
              <h2>Backend API</h2>
              <Badge status={report.status} />
              <label className="a-check a-right">
                <input type="checkbox" checked={issues} onChange={(e) => setIssues(e.target.checked)} />{" "}
                Issues only
              </label>
            </div>
            {issues && passing === checks.length && (
              <div className="a-empty">No issues in this check.</div>
            )}
            {byPriority
              .filter((c) => !issues || c.status !== "ok")
              .map((c) => {
                const Icon =
                  c.status === "ok" ? CircleCheck : c.status === "warning" ? TriangleAlert : CircleX;
                const action = actions[c.name];
                return (
                  <div key={c.name} className={s.check} data-status={c.status}>
                    <Icon size={19} />
                    <div>
                      <strong>{c.name}</strong>
                      <small>{c.message}</small>
                      {action && c.status !== "ok" && (
                        <Link href={action[1]}>
                          {action[0]}
                          <ArrowUpRight size={14} />
                        </Link>
                      )}
                    </div>
                    <div className={s.measure}>
                      <span aria-hidden>
                        <i style={{ width: (100 * c.latency) / Math.max(1, slowest) + "%" }} />
                      </span>
                      <small>{c.latency.toLocaleString("en-US")} ms</small>
                    </div>
                    <Badge status={c.status} />
                  </div>
                );
              })}
          </section>
        </>
      )}
      {history.length > 0 && (
        <section className="a-panel">
          <div className="a-tools">
            <Activity size={18} />
            <h2>Recent checks</h2>
            <small className="a-right">Latest six on this page · EAT</small>
          </div>
          {history.map((run) => (
            <div className="a-row" key={run.checked_at}>
              <strong>{clock.format(new Date(run.checked_at))}</strong>
              <small className="a-grow">
                {run.checks.filter((c) => c.status === "ok").length}/{run.checks.length} passed
              </small>
              <Badge status={run.status} />
            </div>
          ))}
        </section>
      )}
    </>
  );
}
