import { textRows } from "./parse";

function pdfList(bytes: Uint8Array) {
  return new Promise<string>((resolve, reject) => {
    const worker = new Worker(new URL("./pdf.worker.ts", import.meta.url), { type: "module" });
    const finish = (error: string, text?: string) => {
      clearTimeout(timer);
      worker.terminate();
      if (error) reject(Error(error));
      else resolve(text || "");
    };
    const timer = setTimeout(() => finish("This PDF took too long. Try fewer pages."), 25000);
    // PDF.js also posts internal initialization messages on this channel.
    worker.onmessage = (e) => {
      if (typeof e.data?.error === "string" || typeof e.data?.text === "string")
        finish(e.data.error, e.data.text);
    };
    worker.onerror = () => finish("Cannot open this PDF. Try pasting its price list.");
    worker.postMessage(bytes, [bytes.buffer]);
  });
}
export async function readFile(file: File) {
  if (file.size > 5 * 1024 * 1024) throw Error("Use a file up to 5 MB.");
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "xlsx") {
    const { spreadsheet } = await import("./spreadsheet");
    return spreadsheet(new Uint8Array(await file.arrayBuffer()));
  }
  if (ext === "pdf") return textRows(await pdfList(new Uint8Array(await file.arrayBuffer())));
  if (ext === "csv" || ext === "tsv" || ext === "txt") {
    const text = await file.text();
    if (text.includes("\u0000") || text.includes("\ufffd"))
      throw Error("Save the list in UTF-8 or XLSX format.");
    return textRows(text);
  }
  throw Error("Choose an XLSX, CSV, TSV, TXT or text PDF file.");
}
