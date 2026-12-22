"use client";

import Image from "next/image";
import { useState, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Expand,
  ImageOff,
  ImagePlus,
  Link2,
  LoaderCircle,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { type Product, message, request } from "@/components/admin/console";
import { MediaPicker } from "@/components/admin/media-picker";
import { maxGalleryPhotos, validGalleryPhoto } from "@/lib/gallery";
import { preparePhoto } from "./prepare-photo";
import s from "./photos.module.css";

const limit = maxGalleryPhotos + 1;
type LinkDraft = { mode: "add" | "edit"; value: string };

export function ProductPhotos({
  product,
  setPending,
}: {
  product?: Product;
  setPending: (pending: boolean) => void;
}) {
  const [photos, setPhotos] = useState(() => (product ? [product.image, ...(product.gallery || [])] : []));
  const [selected, select] = useState(0);
  const [broken, setBroken] = useState<string[]>([]);
  const [url, setUrl] = useState<LinkDraft>();
  const [removed, setRemoved] = useState<{ url: string; index: number }>();
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [dragging, setDragging] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const current = photos[selected];
  const room = limit - photos.length;

  function change(next: string[], index: number) {
    setPhotos(next);
    select(index);
    setError("");
    setRemoved(undefined);
    setUrl(undefined);
  }

  function move(to: number) {
    if (to < 0 || to >= photos.length || to === selected) return;
    const next = [...photos];
    next.splice(selected, 1);
    next.splice(to, 0, current);
    change(next, to);
  }

  function remove() {
    const next = photos.filter((_, index) => index !== selected);
    change(next, Math.max(0, Math.min(selected, next.length - 1)));
    setRemoved({ url: current, index: selected });
  }

  function apply(value: string, replace = false) {
    const link = value.trim();
    if (!validGalleryPhoto(link)) return setError("Use an HTTPS image link or an image from /images/shop/.");
    if (photos.some((item, index) => item === link && (!replace || index !== selected)))
      return setError("This photo is already in the gallery.");
    const next = [...photos];
    const index = replace ? selected : next.length;
    if (index >= limit) return;
    next[index] = link;
    setBroken((list) => list.filter((item) => item !== link));
    change(next, index);
  }

  async function upload(files: File[]) {
    if (progress || !files.length) return;
    if (files.length > room)
      return setError(
        "You can add " + room + " more " + (room === 1 ? "photo." : "photos.") + " Select fewer files.",
      );
    const next = [...photos];
    const errors: string[] = [];
    setError("");
    setRemoved(undefined);
    setPending(true);
    try {
      // Process sequentially to preserve the selected order and limit peak
      // memory on phones. Keep completed uploads even when another one fails.
      for (let index = 0; index < files.length; index++) {
        const original = files[index];
        setProgress("Adding photo " + (index + 1) + " of " + files.length);
        try {
          const body = new FormData();
          body.set("file", await preparePhoto(original));
          const { url: link } = await request<{ url: string }>("admin/upload", "POST", body);
          if (!validGalleryPhoto(link)) throw Error("Upload returned an invalid photo link.");
          if (next.includes(link)) throw Error("Already added.");
          next.push(link);
          setPhotos([...next]);
          select(next.length - 1);
        } catch (err) {
          errors.push(original.name + " · " + message(err));
        }
      }
    } finally {
      setProgress("");
      setPending(false);
      setError(errors.join("\n"));
    }
  }

  function picture(link: string, alt: string, size: number) {
    return broken.includes(link) || !validGalleryPhoto(link) ? (
      <ImageOff size={22} role="img" aria-label="Preview unavailable" />
    ) : (
      <Image
        unoptimized
        src={link}
        width={size}
        height={size}
        alt={alt}
        onError={() => setBroken((list) => (list.includes(link) ? list : [...list, link]))}
      />
    );
  }

  return (
    <section className={s.photos} aria-label="Product photos" aria-busy={!!progress}>
      <div className={s.heading}>
        <h3>Product photos</h3>
        <span>
          {photos.length} / {limit}
        </span>
      </div>
      {photos.map((photo, index) => (
        <input key={photo} type="hidden" name={index ? "gallery" : "image"} value={photo} />
      ))}
      <fieldset className={s.tools} disabled={!!progress || !!url}>
        {current && (
          <>
            <div className={s.stage}>
              <div className={s.main}>
                {picture(current, "Selected product photo", 240)}
                {validGalleryPhoto(current) && !broken.includes(current) && (
                  <a
                    href={current}
                    target="_blank"
                    rel="noreferrer"
                    title="Open full image"
                    aria-label="Open full image in a new tab"
                  >
                    <Expand size={16} />
                  </a>
                )}
              </div>
              <div className={s.controls}>
                <div className={s.move}>
                  <button
                    type="button"
                    aria-label="Move photo earlier"
                    disabled={selected === 0}
                    onClick={() => move(selected - 1)}
                  >
                    <ArrowLeft size={17} />
                  </button>
                  <strong aria-live="polite">
                    {selected + 1} / {photos.length}
                  </strong>
                  <button
                    type="button"
                    aria-label="Move photo later"
                    disabled={selected === photos.length - 1}
                    onClick={() => move(selected + 1)}
                  >
                    <ArrowRight size={17} />
                  </button>
                </div>
                {selected === 0 ? (
                  <span className={s.cover}>
                    <Check size={16} /> Cover photo
                  </span>
                ) : (
                  <button type="button" className={s.setCover} onClick={() => move(0)}>
                    Make cover
                  </button>
                )}
                <div className={s.edit}>
                  <button
                    type="button"
                    aria-label="Edit image URL"
                    title="Edit image URL"
                    onClick={() => {
                      setError("");
                      setUrl({ mode: "edit", value: current });
                    }}
                  >
                    <Link2 size={17} />
                  </button>
                  <button
                    type="button"
                    aria-label="Remove photo from product"
                    title="Remove photo from product"
                    onClick={remove}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            </div>
            {photos.length > 1 && (
              <div className={s.thumbs} role="group" aria-label="Choose a photo to edit">
                {photos.map((photo, index) => (
                  <button
                    type="button"
                    key={photo}
                    aria-pressed={index === selected}
                    aria-label={index === 0 ? "Select cover photo" : "Select photo " + (index + 1)}
                    onClick={() => {
                      select(index);
                      setError("");
                    }}
                  >
                    {picture(photo, "", 96)}
                    {index === 0 && <span>Cover</span>}
                  </button>
                ))}
              </div>
            )}
            {broken.includes(current) && <small>Preview unavailable. Check this photo’s link.</small>}
          </>
        )}
        {removed && (
          <div className={s.restore} role="status">
            Photo removed from product.
            <button
              type="button"
              onClick={() => {
                const next = [...photos];
                next.splice(removed.index, 0, removed.url);
                change(next, removed.index);
              }}
            >
              <Undo2 size={16} /> Undo
            </button>
          </div>
        )}
        {(room > 0 || progress) && (
          <>
            <input
              ref={file}
              hidden
              type="file"
              aria-label="Upload product photos"
              accept="image/jpeg,image/png,image/avif,image/webp,image/heic,image/heif"
              multiple
              onChange={(e) => {
                void upload(Array.from(e.target.files || []));
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className={s.upload}
              data-drag={dragging}
              onClick={() => file.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                if (!url && !progress) setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (!e.currentTarget.matches(":disabled")) void upload(Array.from(e.dataTransfer.files));
              }}
            >
              {progress ? <LoaderCircle className="a-spin" size={22} /> : <ImagePlus size={22} />}
              <span>
                <strong role="status">{progress || "Upload photos"}</strong>
                <small>
                  {progress ? "Keep this window open." : "Choose multiple angles or drop files here."}
                </small>
              </span>
            </button>
            {!progress && (
              <div className={s.add}>
                <MediaPicker choose={(link) => apply(link)} />
                <button
                  className="a-btn"
                  type="button"
                  onClick={() => {
                    setError("");
                    setUrl({ mode: "add", value: "" });
                  }}
                >
                  <Link2 size={16} /> Add URL
                </button>
              </div>
            )}
          </>
        )}
      </fieldset>
      {url && (
        <div className={s.url}>
          <label>
            {url.mode === "edit" ? "Edit image URL" : "Image URL"}
            <input
              autoFocus
              name="photoUrl"
              value={url.value}
              placeholder="https://… or /images/shop/…"
              maxLength={2048}
              inputMode="url"
              onChange={(e) => {
                setUrl({ ...url, value: e.target.value });
                setError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  apply(url.value, url.mode === "edit");
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  setError("");
                  setUrl(undefined);
                }
              }}
            />
          </label>
          <div className="a-flex">
            <button
              type="button"
              className="a-btn"
              onClick={() => {
                setError("");
                setUrl(undefined);
              }}
            >
              <X size={16} />
              Cancel
            </button>
            <button
              type="button"
              className="a-btn primary"
              onClick={() => apply(url.value, url.mode === "edit")}
            >
              {url.mode === "edit" ? "Update photo" : "Add photo"}
            </button>
          </div>
        </div>
      )}
      {error && (
        <div className={"a-alert " + s.error} role="alert">
          {error}
        </div>
      )}
      <small>
        {room === 0
          ? "All 10 slots are in use. Remove a photo to add another."
          : "JPEG, PNG, WebP or AVIF. Large images are resized."}{" "}
        The first photo appears in the shop and cart.
      </small>
    </section>
  );
}
