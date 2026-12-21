import { unzipSync, strFromU8, zipSync, strToU8 } from "fflate";
import { template } from "./parse";

const sheets = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

export function downloadTemplate() {
  const headings = template
    .trim()
    .split(",")
    .map(
      (key, i) => '<c r="' + String.fromCharCode(65 + i) + '1" t="inlineStr"><is><t>' + key + "</t></is></c>",
    )
    .join("");
  const links = (kind: string, to: string) =>
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' +
    rel +
    "/" +
    kind +
    '" Target="' +
    to +
    '"/></Relationships>';
  const file = zipSync({
    "[Content_Types].xml": strToU8(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(links("officeDocument", "xl/workbook.xml")),
    "xl/workbook.xml": strToU8(
      '<workbook xmlns="' +
        sheets +
        '" xmlns:r="' +
        rel +
        '"><sheets><sheet name="Products" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": strToU8(links("worksheet", "worksheets/sheet1.xml")),
    "xl/worksheets/sheet1.xml": strToU8(
      '<worksheet xmlns="' +
        sheets +
        '"><cols><col min="1" max="10" width="21" customWidth="1"/></cols><sheetData><row r="1">' +
        headings +
        "</row></sheetData></worksheet>",
    ),
  });
  const link = document.createElement("a");
  link.download = "Carwo-Gobsan-Products.xlsx";
  link.href = URL.createObjectURL(
    new Blob([new Uint8Array(file)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

// Import only the first visible worksheet and its text. No formulas, macros, media or external links.
export function spreadsheet(bytes: Uint8Array) {
  let length = 0;
  const files = unzipSync(bytes, {
    filter(info) {
      if (
        !/^xl\/(?:worksheets\/sheet\d+\.xml|sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels)$/.test(
          info.name,
        )
      )
        return false;
      length += info.originalSize;
      if (length > 8 * 1024 * 1024)
        throw Error("This workbook is too large. Copy the products into a blank template.");
      return true;
    },
  });
  function doc(name: string) {
    if (!files[name]) throw Error("Check that the workbook has a worksheet with products.");
    const text = strFromU8(files[name]);
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error("Unsupported workbook contents.");
    const xml = new DOMParser().parseFromString(text, "application/xml");
    if (xml.querySelector("parsererror")) throw Error("Cannot read the workbook. Export it again as XLSX.");
    return xml;
  }
  const nodes = (e: Document | Element, name: string) => Array.from(e.getElementsByTagNameNS("*", name));
  const sheet = nodes(doc("xl/workbook.xml"), "sheet").find(
    (n) => !n.hasAttribute("state") || n.getAttribute("state") === "visible",
  );
  const sheetId = sheet?.getAttributeNS(rel, "id") || sheet?.getAttribute("r:id");
  const target = nodes(doc("xl/_rels/workbook.xml.rels"), "Relationship")
    .find((r) => r.getAttribute("Id") === sheetId)
    ?.getAttribute("Target");
  if (!target) throw Error("No visible worksheet found.");
  const page = doc(target.startsWith("/") ? target.slice(1) : "xl/" + target);
  const text = (node: Element) =>
    nodes(node, "t")
      .map((t) => t.textContent)
      .join("");
  const shared = files["xl/sharedStrings.xml"] ? nodes(doc("xl/sharedStrings.xml"), "si").map(text) : [];
  return nodes(page, "row").map((r) => {
    const row: string[] = [];
    for (const cell of nodes(r, "c")) {
      const ref = cell.getAttribute("r") || "";
      if (nodes(cell, "f").length || cell.getAttribute("t") === "e")
        throw Error("Check cell " + ref + ". Replace formulas or errors with plain values.");
      const column =
        ref
          .replace(/[0-9]/g, "")
          .split("")
          .reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
      if (column < 0 || column >= 64) throw Error("Use the first 64 columns of the worksheet.");
      const type = cell.getAttribute("t");
      const raw = nodes(cell, "v")[0]?.textContent || "";
      const value = type === "s" ? shared[Number(raw)] : type === "inlineStr" ? text(cell) : raw;
      if (value === undefined) throw Error("Check cell " + ref + " and export the sheet again.");
      row[column] = value.trim();
    }
    return row;
  });
}
