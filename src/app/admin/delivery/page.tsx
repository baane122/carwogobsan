"use client";

import { useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import {
  Badge,
  Editor,
  Finder,
  Header,
  LoadState,
  request,
  slugify,
  usd,
  useResource,
} from "@/components/admin/console";

type Zone = {
  id: string;
  city: string;
  district: string | null;
  fee: number | null;
  eta: string;
  active: boolean;
};
export default function Delivery() {
  const resource = useResource<{ zones: Zone[] }>("delivery?admin=1");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<string>();
  const zones = resource.data?.zones || [];
  const rows = zones.filter(
    (z) =>
      (!filter ||
        (filter === "quote"
          ? z.fee === null
          : filter === "disabled"
            ? !z.active
            : z.city === "Hargeisa")) &&
      [z.city, z.district]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const current = zones.find((z) => z.id === selected);
  const save = async (data: FormData) => {
    const id =
      current?.id || slugify(data.get("city") + "-" + data.get("district"));
    await request("delivery", current ? "PATCH" : "POST", {
      ...Object.fromEntries(data),
      id,
      district: data.get("district") || null,
      fee: data.get("fee") === "" ? null : Number(data.get("fee")),
      active: data.has("active"),
    });
    await resource.reload();
  };
  return (
    <>
      <Header
        title="Delivery"
        sub="Set a fixed fee or quote each order individually."
      >
        <button
          className="a-btn primary"
          disabled={!resource.data}
          onClick={() => setSelected("")}
        >
          <Plus size={16} />
          Add zone
        </button>
      </Header>
      <LoadState resource={resource} />
      {resource.data && (
        <div className="a-panel">
          <div className="a-tools">
            <Finder value={q} onChange={setQ} hint="Search city or district" />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label="Filter delivery zones"
            >
              <option value="">All zones</option>
              <option value="local">Hargeisa</option>
              <option value="quote">Quote required</option>
              <option value="disabled">Disabled</option>
            </select>
          </div>
          {!rows.length && <div className="a-empty">No matching zones.</div>}
          {rows.map((z) => (
            <button
              className="a-row"
              key={z.id}
              onClick={() => setSelected(z.id)}
            >
              <span className="a-grow">
                <strong>
                  {z.city}
                  {z.district ? " · " + z.district : ""}
                </strong>
                <small>{z.eta}</small>
              </span>
              {!z.active && <Badge status="disabled" />}
              <strong>{z.fee === null ? "Quote" : usd(z.fee)}</strong>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      )}
      {selected !== undefined && (
        <Editor
          title={current ? "Edit delivery zone" : "Add delivery zone"}
          onSave={save}
          close={() => setSelected(undefined)}
          onDelete={
            current && current.id !== "other"
              ? async () => {
                  await request(
                    "delivery?id=" + encodeURIComponent(current.id),
                    "DELETE",
                  );
                  await resource.reload();
                }
              : undefined
          }
        >
          <label>
            City
            <input required name="city" defaultValue={current?.city} />
          </label>
          <label>
            District (optional)
            <input name="district" defaultValue={current?.district || ""} />
          </label>
          <label>
            Delivery fee (USD)
            <input
              type="number"
              step="0.01"
              min="0"
              name="fee"
              placeholder="Quote at checkout"
              defaultValue={current?.fee ?? ""}
            />
            <small>Leave blank to quote. Enter 0 for free delivery.</small>
          </label>
          <label>
            Delivery estimate
            <input name="eta" defaultValue={current?.eta} />
          </label>
          <label className="a-check">
            <input
              type="checkbox"
              name="active"
              defaultChecked={current?.active ?? true}
            />
            Available at checkout
          </label>
        </Editor>
      )}
    </>
  );
}
