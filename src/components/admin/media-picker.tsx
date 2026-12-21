"use client";
import dynamic from "next/dynamic";
import { Images, X } from "lucide-react";
import { useRef, useState } from "react";
const Library = dynamic(() => import("./media-library"), {
  ssr: false,
  loading: () => <p className="a-empty">Loading images…</p>,
});

export function MediaPicker({ choose }: { choose: (url: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="a-btn"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <Images size={16} />
        Choose existing
      </button>
      <dialog
        ref={dialog}
        className="a-library"
        aria-label="Choose an image"
        onClose={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === dialog.current) dialog.current.close();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
        }}
      >
        <div>
          <div className="a-flex">
            <h2>Choose an image</h2>
            <button
              className="a-icon a-right"
              aria-label="Close image library"
              type="button"
              onClick={() => dialog.current?.close()}
            >
              <X size={19} />
            </button>
          </div>
          {open && (
            <Library
              choose={(url) => {
                choose(url);
                dialog.current?.close();
              }}
            />
          )}
        </div>
      </dialog>
    </>
  );
}
