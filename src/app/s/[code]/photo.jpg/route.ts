import { getSelection } from "@/lib/server/selection";
import { selectionImage } from "@/lib/server/selection-image";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: { code: string } }) {
  try {
    const selection = await getSelection(params.code);
    if (!selection?.items.length) return new Response(null, { status: 404 });
    const image = await selectionImage(selection);
    return new Response(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(image.length),
        "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=300",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch {
    // Let the selection page fall back to the item list on a temporary outage.
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } });
  }
}
