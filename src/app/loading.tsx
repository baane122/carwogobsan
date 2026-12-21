import Image from "next/image";

export default function Loading() {
  return (
    <div className="grid min-h-[44dvh] place-items-center" role="status">
      <div className="relative grid size-20 place-items-center rounded-full bg-[#faf7f3]">
        <Image
          src="/images/shop/logo.webp"
          width={56}
          height={56}
          alt="Carwo Gobsan"
          unoptimized
          loading="eager"
        />
        <span
          aria-hidden
          className="absolute inset-0 rounded-full border-2 border-[#f4e9e3] border-t-[#d20d0d] motion-safe:animate-spin"
        />
        <span className="sr-only">Loading · Waa la furayaa</span>
      </div>
    </div>
  );
}
