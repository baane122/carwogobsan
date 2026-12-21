"use client";
import { RefreshCw } from "lucide-react";
import {
  Badge,
  Header,
  LoadState,
  fmtDate,
  useResource,
} from "@/components/admin/console";

type Report = {
  status: string;
  checked_at: string;
  checks: { name: string; status: string; latency: number; message: string }[];
};
export default function Health() {
  const resource = useResource<Report>("admin/health");
  const report = resource.data;
  return (
    <>
      <Header
        title="System health"
        sub="Run live checks against the store backend."
      >
        <button
          className="a-btn primary"
          disabled={resource.busy}
          onClick={resource.reload}
        >
          <RefreshCw size={16} />
          Run checks
        </button>
      </Header>
      <LoadState resource={resource} />
      {report && !resource.error && (
        <section className="a-panel">
          <div className="a-tools">
            <h2>Backend API</h2>
            <Badge status={report.status} />
            <small className="a-right">
              Checked {fmtDate(report.checked_at)} EAT
            </small>
          </div>
          {report.checks.map((c) => (
            <div className="a-row" key={c.name}>
              <div className="a-grow">
                <strong>{c.name}</strong>
                <small>{c.message}</small>
              </div>
              <small>{c.latency} ms</small>
              <Badge status={c.status} />
            </div>
          ))}
        </section>
      )}
    </>
  );
}
