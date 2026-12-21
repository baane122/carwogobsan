"use client";
import { useState } from "react";
import Image from "next/image";
import { Check, Copy, UploadCloud, ImagePlus } from "lucide-react";
import { Finder, LoadState, message, Pager, request, useResource } from "./console";
import s from "./media.module.css";
type Asset = { url: string; name: string; tag: string; search: string };
type Media = { images: Asset[]; storageAvailable: boolean; truncated: boolean };

export default function MediaLibrary({ choose }: { choose?: (url: string) => void }) {
  const media = useResource<Media>("admin/media");
  const [term, search] = useState(""),
    [tag, filter] = useState("All"),
    [page, go] = useState(0);
  const [copied, mark] = useState(""),
    [progress, report] = useState(""),
    [status, setStatus] = useState("");
  const [errors, fail] = useState<string[]>([]);
  const size = choose ? 12 : 24;
  const items = (media.data?.images || []).filter(
    (i) =>
      (tag === "All" || i.tag === tag) &&
      [i.name, i.search].join(" ").toLowerCase().includes(term.toLowerCase().trim()),
  );
  const current = Math.max(0, Math.min(page, Math.ceil(items.length / size) - 1));
  async function upload(files: File[]) {
    fail([]);
    setStatus("");
    if (!files.length) return;
    if (files.length > 20) {
      fail(["Choose up to 20 images at a time."]);
      return;
    }
    const failed: string[] = [];
    let completed = 0;
    for (const file of files) {
      report("Uploading " + (completed + failed.length + 1) + " of " + files.length);
      try {
        if (!/^image\/(webp|png|avif|jpeg)$/.test(file.type)) throw Error("Choose JPG, PNG, AVIF or WebP.");
        if (file.size > 5 * 1024 * 1024) throw Error("Choose an image under 5 MB.");
        const data = new FormData();
        data.set("file", file);
        await request("admin/upload", "POST", data);
        completed++;
      } catch (error) {
        failed.push(file.name + " · " + message(error));
      }
    }
    fail(failed);
    report("");
    if (completed) {
      setStatus(completed + " of " + files.length + " images uploaded.");
      go(0);
      search("");
      filter("Uploads");
      await media.reload();
    }
  }
  return (
    <div className={s.body}>
      {!choose && (
        <label
          className={s.upload}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!progress) void upload(Array.from(e.dataTransfer.files));
          }}
        >
          <UploadCloud size={28} />
          <span>
            <b>{progress || "Choose photos or drop them here"}</b>
            <small>Up to 20 public store images · JPG, PNG, AVIF or WebP · 5 MB each</small>
          </span>
          <input
            type="file"
            className="sr-only"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif"
            disabled={!!progress}
            onChange={(e) => {
              void upload(Array.from(e.target.files || []));
              e.target.value = "";
            }}
          />
        </label>
      )}
      {status && (
        <p role="status" className="a-notice">
          {status}
        </p>
      )}
      {errors.map((error, index) => (
        <p className="a-alert" key={index} role="alert">
          {error}
        </p>
      ))}
      <div className={s.controls}>
        <Finder
          value={term}
          hint="Search photos"
          onChange={(value) => {
            search(value);
            go(0);
          }}
        />
        <select
          aria-label="Image source"
          value={tag}
          onChange={(e) => {
            filter(e.target.value);
            go(0);
          }}
        >
          {["All", "Uploads", "Campaigns", "Catalog"].map((v) => (
            <option key={v} value={v}>
              {v === "All" ? "All images" : v}
            </option>
          ))}
        </select>
      </div>
      <LoadState resource={media} />
      {media.data && (
        <>
          {!media.data.storageAvailable && (
            <p className="a-alert">
              Storage is unavailable.{" "}
              <button className="a-btn" type="button" onClick={media.reload}>
                Retry
              </button>
            </p>
          )}
          {media.data.truncated && <p>Showing the latest 2,000 uploads.</p>}
          <div className={s.grid} data-picker={!!choose}>
            {items.slice(current * size, (current + 1) * size).map((image) => (
              <button
                key={image.url}
                className={s.asset}
                type="button"
                title={(choose ? "Use " : "Copy URL for ") + image.name}
                onClick={async () => {
                  if (choose) {
                    choose(image.url);
                    return;
                  }
                  try {
                    await navigator.clipboard.writeText(new URL(image.url, window.location.origin).href);
                    mark(image.url);
                    setStatus("Copied the image link for " + image.name + ".");
                  } catch {
                    fail(["Copy the image link manually · " + image.url]);
                  }
                }}
              >
                <div>
                  <Image fill unoptimized src={image.url} alt="" sizes="180px" />
                </div>
                <span>
                  <b>{image.name}</b>
                  {choose ? (
                    <ImagePlus size={15} />
                  ) : copied === image.url ? (
                    <Check size={15} />
                  ) : (
                    <Copy size={15} />
                  )}
                </span>
              </button>
            ))}
          </div>
          <Pager page={current} setPage={go} count={items.length} limit={size} />
        </>
      )}
    </div>
  );
}
