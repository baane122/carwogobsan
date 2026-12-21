import { getDocument } from "unpdf/pdfjs";

// Load the text-only parser in a disposable worker to keep large PDFs off the main thread.
self.onmessage = async ({ data }: MessageEvent<Uint8Array>) => {
  try {
    const task = getDocument({ data, useWasm: false, disableFontFace: true, useSystemFonts: false });
    const pdf = await task.promise;
    if (pdf.numPages > 12) return self.postMessage({ error: "Use a PDF with 12 pages or fewer." });
    const lines: string[] = [];
    let length = 0;
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const { items } = await page.getTextContent();
      let line = "",
        baseline = 0;
      for (const item of items) {
        if (!("str" in item) || !item.str.trim()) continue;
        length += item.str.length;
        if (length > 150000) return self.postMessage({ error: "Split the price list into smaller PDFs." });
        const y = item.transform[5];
        if (line && Math.abs(y - baseline) > 3) {
          lines.push(line);
          line = "";
        }
        line += (line ? " " : "") + item.str.trim();
        baseline = y;
      }
      if (line) lines.push(line);
      page.cleanup();
    }
    await task.destroy();
    self.postMessage(
      lines.length
        ? { text: lines.join("\n") }
        : { error: "This PDF has no readable text. Paste the product list or use Excel." },
    );
  } catch {
    self.postMessage({ error: "Use a text PDF without password protection or paste the price list." });
  }
};
