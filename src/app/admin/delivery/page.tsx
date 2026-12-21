"use client";

import { useState } from "react";
import {
  ChevronRight,
  Plus,
  CircleDollarSign,
  MapPinned,
  CirclePause,
  MessageCircle,
  Check,
  X,
} from "lucide-react";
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
  message,
} from "@/components/admin/console";
import { Csv, Queues } from "../orders/operations";
import s from "../orders/operations.module.css";
import style from "./delivery.module.css";

type Zone = {
  id: string;
  city: string;
  district: string | null;
  fee: number | null;
  eta: string;
  active: boolean;
};

const label = (z: Zone) => [z.city, z.district].filter(Boolean).join(" · ");
const rate = (amount: number | null) =>
  amount === null ? "Quote" : amount === 0 ? "Free" : usd(amount);

export default function Delivery() {
  const resource = useResource<{ zones: Zone[] }>("delivery?admin=1");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [city, setCity] = useState("");
  const [selected, setSelected] = useState<string>();
  const [chosen, setChosen] = useState<string[]>([]);
  const [bulk, setBulk] = useState(false);
  const [notice, setNotice] = useState("");
  const zones = resource.data?.zones || [];
  const active = zones.filter((z) => z.active);
  const districts = active.filter((z) => z.city === "Hargeisa" && z.district).length;
  const cities = Array.from(new Set(zones.map((z) => z.city))).sort();
  const rows = zones.filter(
    (z) =>
      (!city || city === z.city) &&
      (!filter ||
        (filter === "disabled"
          ? !z.active
          : z.active &&
            (filter === "active" ||
              (filter === "quote"
                ? z.fee === null
                : filter === "free"
                  ? z.fee === 0
                  : z.fee !== null && z.fee > 0)))) &&
      label(z).toLowerCase().includes(q.trim().toLowerCase()),
  );
  const current = zones.find((z) => z.id === selected);
  const batch = zones.filter((z) => chosen.includes(z.id));
  const eligible = rows.filter((z) => z.id !== "other");
  const allSelected = eligible.length > 0 && eligible.every((z) => chosen.includes(z.id));
  function apply(value: string) {
    setFilter(value);
    setQ("");
    setCity("");
    setChosen([]);
  }
  const save = async (data: FormData) => {
    const town = String(data.get("city")).trim(),
      district = String(data.get("district") || "").trim() || null;
    const id = current?.id || slugify([town, district].filter(Boolean).join("-")).slice(0, 150);
    if (!id) throw new Error("Use a city name with letters or numbers.");
    if (
      zones.some(
        (z) =>
          z.id !== current?.id &&
          (z.id === id ||
            (z.city.toLowerCase() === town.toLowerCase() &&
              (z.district || "").toLowerCase() === (district || "").toLowerCase())),
      )
    )
      throw new Error("That area already exists. Open it to edit the rate.");
    const row = {
      city: town,
      district,
      fee: data.get("fee") === "" ? null : Number(data.get("fee")),
      eta: String(data.get("eta") || "").trim(),
      active: data.has("active"),
    };
    const changes = Object.fromEntries(
      Object.entries(row).filter(([key, v]) => !current || Reflect.get(current, key) !== v),
    );
    if (!Object.keys(changes).length) return;
    await request("delivery", current ? "PATCH" : "POST", { id, ...changes });
    setNotice([town, district].filter(Boolean).join(" · ") + " saved.");
    setChosen([]);
    await resource.reload();
  };
  const csv = () => [
    ["City", "District", "Delivery fee USD", "Pricing", "Estimate", "Active"],
    ...rows.map((z) => [
      z.city,
      z.district,
      z.fee,
      z.fee === null ? "Quote" : z.fee === 0 ? "Free" : "Fixed",
      z.eta,
      z.active ? "Yes" : "No",
    ]),
  ];
  return (
    <>
      <Header
        title="Delivery"
        sub={
          resource.data
            ? active.length +
              (active.length === 1 ? " active zone · " : " active zones · ") +
              districts +
              (districts === 1 ? " Hargeisa district" : " Hargeisa districts")
            : "Manage delivery rates and availability."
        }
      >
        <div className={s.actions}>
          <Csv name="delivery" rows={csv} disabled={!rows.length || resource.busy} />
          <button
            className="a-btn primary"
            disabled={!resource.data || resource.busy}
            onClick={() => setSelected("")}
          >
            <Plus size={16} /> Add zone
          </button>
        </div>
      </Header>
      {notice && (
        <p role="status" className="a-notice">
          {notice}
        </p>
      )}
      {(!resource.data || resource.error) && <LoadState resource={resource} />}
      {resource.data && (
        <>
          <Queues
            label="Coverage"
            choices={[
              {
                label: "All zones",
                count: zones.length,
                icon: MapPinned,
                active: !filter,
                choose: () => apply(""),
              },
              {
                label: "Free delivery",
                count: active.filter((z) => z.fee === 0).length,
                icon: CircleDollarSign,
                active: filter === "free",
                choose: () => apply("free"),
              },
              {
                label: "By quote",
                count: active.filter((z) => z.fee === null).length,
                icon: MessageCircle,
                active: filter === "quote",
                choose: () => apply("quote"),
              },
              {
                label: "Disabled",
                count: zones.length - active.length,
                icon: CirclePause,
                active: filter === "disabled",
                choose: () => apply("disabled"),
              },
            ]}
          />
          <div className="a-panel">
            <div className="a-tools">
              <Finder
                value={q}
                onChange={(v) => {
                  setQ(v);
                  setChosen([]);
                }}
                hint="Search city or district"
              />
              <select
                value={city}
                aria-label="City"
                onChange={(e) => {
                  setCity(e.target.value);
                  setChosen([]);
                }}
              >
                <option value="">All cities</option>
                {cities.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
              <select
                aria-label="Filter delivery zones"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setChosen([]);
                }}
              >
                <option value="">All zones</option>
                <option value="active">Active</option>
                <option value="free">Free</option>
                <option value="fixed">Fixed fee</option>
                <option value="quote">By quote</option>
                <option value="disabled">Disabled</option>
              </select>
            </div>
            {rows.length > 0 && (
              <div className={style.bar}>
                <label className="a-check">
                  <input
                    type="checkbox"
                    aria-label="Select visible zones"
                    disabled={!eligible.length}
                    checked={allSelected}
                    onChange={() => setChosen(allSelected ? [] : eligible.map((z) => z.id))}
                  />
                  {chosen.length
                    ? chosen.length + " selected"
                    : rows.length + (rows.length === 1 ? " zone" : " zones")}
                </label>
                {chosen.length > 0 ? (
                  <div className={s.actions}>
                    <button
                      className="a-icon"
                      aria-label="Clear selection"
                      onClick={() => setChosen([])}
                    >
                      <X size={16} />
                    </button>
                    <button
                      className="a-btn primary"
                      disabled={resource.busy}
                      onClick={() => setBulk(true)}
                    >
                      Set rates
                    </button>
                  </div>
                ) : (
                  <small>Select zones to set rates together</small>
                )}
              </div>
            )}
            {!rows.length && <div className="a-empty">No matching zones.</div>}
            {rows.map((z) => (
              <div className={style.zone} key={z.id} data-selected={chosen.includes(z.id)}>
                <label className="a-check">
                  <input
                    type="checkbox"
                    aria-label={"Select " + label(z)}
                    disabled={z.id === "other"}
                    checked={chosen.includes(z.id)}
                    onChange={(e) =>
                      setChosen(
                        e.target.checked ? [...chosen, z.id] : chosen.filter((id) => id !== z.id),
                      )
                    }
                  />
                </label>
                <button className="a-row" onClick={() => setSelected(z.id)}>
                  <span className="a-grow">
                    <strong>{label(z)}</strong>
                    <small>
                      {z.id === "other" ? "Edit this fallback rate separately" : z.eta || "No estimate"}
                    </small>
                  </span>
                  <span className={style.rate}>
                    <strong>{rate(z.fee)}</strong>
                    {!z.active && <Badge status="disabled" />}
                  </span>
                  <ChevronRight size={16} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      {bulk && (
        <Batch
          zones={batch}
          close={() => setBulk(false)}
          reload={resource.reload}
          done={(n) => {
            setChosen([]);
            setNotice(n + (n === 1 ? " zone updated." : " zones updated."));
          }}
        />
      )}
      {selected !== undefined && (
        <Editor
          title={current ? "Edit delivery zone" : "Add delivery zone"}
          onSave={save}
          close={() => setSelected(undefined)}
          onDelete={
            current && current.id !== "other"
              ? async () => {
                  await request("delivery?id=" + encodeURIComponent(current.id), "DELETE");
                  setChosen([]);
                  setNotice(label(current) + " deleted.");
                  await resource.reload();
                }
              : undefined
          }
        >
          <label>
            City
            <input
              required
              name="city"
              minLength={2}
              maxLength={100}
              defaultValue={current?.city}
              readOnly={current?.id === "other"}
            />
          </label>
          <label>
            District (optional)
            <input
              name="district"
              maxLength={100}
              defaultValue={current?.district || ""}
              readOnly={current?.id === "other"}
            />
          </label>
          <label>
            Delivery fee (USD)
            <input
              type="number"
              step="0.01"
              min="0"
              max="100000"
              name="fee"
              placeholder="Quote at checkout"
              defaultValue={current?.fee ?? ""}
            />
            <small>
              {current?.id === "other"
                ? "This rate covers every unlisted town. Leave blank for individual quotes."
                : "Leave blank to quote. Enter 0 for free delivery."}
            </small>
          </label>
          <label>
            Delivery estimate
            <input name="eta" maxLength={200} defaultValue={current?.eta} />
          </label>
          <label className="a-check">
            <input type="checkbox" name="active" defaultChecked={current?.active ?? true} /> Available at
            checkout
          </label>
        </Editor>
      )}
    </>
  );
}

function Batch({
  zones,
  close,
  reload,
  done,
}: {
  zones: Zone[];
  close: () => void;
  reload: () => Promise<void>;
  done: (count: number) => void;
}) {
  const [mode, setMode] = useState("");
  const [fee, setFee] = useState("");
  const [progress, setProgress] = useState("");
  const price = mode === "quote" ? null : mode === "free" ? 0 : Number(fee);
  const valid = mode !== "" && (mode !== "fixed" || (Number(fee) > 0 && Number(fee) <= 100000));
  const changes = zones.filter((z) => z.fee !== price);
  async function save() {
    if (!valid || !changes.length) throw new Error("Choose a different rate for at least one zone.");
    let updated = 0;
    try {
      for (const zone of changes) {
        setProgress("Updating " + (updated + 1) + " of " + changes.length + " · " + label(zone));
        await request("delivery", "PATCH", { id: zone.id, fee: price });
        updated++;
      }
    } catch (err) {
      throw new Error(
        updated +
          " of " +
          changes.length +
          " saved. Stopped at " +
          label(changes[updated]) +
          ". " +
          message(err),
      );
    } finally {
      setProgress("");
      await reload();
    }
    done(updated);
  }
  return (
    <Editor
      title="Set delivery rates"
      onSave={save}
      close={close}
      submit={
        valid
          ? "Apply to " + changes.length + (changes.length === 1 ? " zone" : " zones")
          : "Apply rates"
      }
    >
      <label>
        Pricing
        <select required aria-label="Pricing" value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="">Choose a rate</option>
          <option value="fixed">Fixed fee</option>
          <option value="free">Free delivery</option>
          <option value="quote">Quote each order</option>
        </select>
      </label>
      {mode === "fixed" && (
        <label>
          Fee per delivery (USD)
          <input
            type="number"
            required
            step=".01"
            min=".01"
            max="100000"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
          />
        </label>
      )}
      <div>
        <h2>
          {zones.length} selected {zones.length === 1 ? "zone" : "zones"}
        </h2>
        {zones.map((z) => (
          <div key={z.id} className="a-line">
            <span>{label(z)}</span>
            <strong>
              {rate(z.fee)}
              {valid && price !== z.fee ? " → " + rate(price) : ""}
            </strong>
          </div>
        ))}
      </div>
      {valid && changes.length > 0 && (
        <label key={String(price)} className="a-check">
          <input type="checkbox" required />
          Apply these rates to new orders. Zone availability stays the same.
        </label>
      )}
      {valid && !changes.length && (
        <p className="a-notice">
          <Check size={16} />
          These zones already have that rate.
        </p>
      )}
      {progress && <p role="status">{progress}</p>}
    </Editor>
  );
}
