"use client";
export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="a-alert">
      Could not open this page.
      <button className="a-btn" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
