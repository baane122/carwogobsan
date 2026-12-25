/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    // Uploaded objects use a new UUID on each replacement.
    minimumCacheTTL: 604800,
    imageSizes: [16, 32, 48, 64, 96, 128, 192, 256, 384, 480],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "doxqagslabdcakbpppre.supabase.co",
        pathname: "/storage/v1/object/public/cg-images/**",
      },
    ],
  },
  experimental: {
    cpus: 3,
    serverComponentsExternalPackages: ["fontkit"],
    optimizePackageImports: ["lucide-react", "framer-motion"],
    outputFileTracingIncludes: {
      "/s/**/photo.jpg": [
        "./public/images/shop/*.webp",
        // Sharp loads libvips through a native binding, outside Next’s JS trace.
        "./node_modules/@img/sharp-libvips-linux-x64/lib/**",
        "./node_modules/@img/sharp-linux-x64/lib/**",
        "./node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-*.woff2",
        "./node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
      ],
    },
  },
  async redirects() {
    return [{ source: "/delivery", destination: "/cart#delivery", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      // Only Next's content-hashed assets are immutable. These filenames can be replaced.
      ...["/images/shop/:path*", "/icons/:path*"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=86400" }],
      })),
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
};
export default nextConfig;
