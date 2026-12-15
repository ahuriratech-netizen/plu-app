import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Back, Front, readMember } from "../components/PLUCard";

/**
 * Download the PLU card. Each face is drawn off-screen, flat, at ISO/IEC 7810 ID-1
 * size for 300 dpi (1011 x 638 px = 85.6 x 54 mm), then saved as
 *  - "png": one image with the front above the back, or
 *  - "pdf": an A4 page with both faces at true card size, ready to print and cut.
 */
const PX_W = 1011, PX_H = 638;
const MM = 72 / 25.4; // PDF points per millimetre

async function renderFaces(member: any, signature: string | null): Promise<{ front: HTMLCanvasElement; back: HTMLCanvasElement }> {
  const { toCanvas } = await import("html-to-image");
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${PX_W}px;pointer-events:none;`;
  document.body.appendChild(host);
  const root = createRoot(host);
  const d = readMember(member);
  const wrap = { width: PX_W, height: PX_H, position: "relative" as const, containerType: "inline-size" as const };
  try {
    flushSync(() => root.render(
      <div style={{ background: "transparent" }}>
        <div data-face="front" style={wrap}><Front d={d} flat signature={signature} /></div>
        <div data-face="back" style={wrap}><Back d={d} flat /></div>
      </div>,
    ));
    // Wait for the photo, logo and signature to load before drawing.
    await Promise.all(Array.from(host.querySelectorAll("img")).map(img =>
      img.complete ? Promise.resolve() : new Promise<void>(r => { img.onload = img.onerror = () => r(); })));
    await (document as any).fonts?.ready;
    const opts = {
      width: PX_W, height: PX_H, pixelRatio: 1, cacheBust: true,
      filter: (n: HTMLElement) => !(n instanceof HTMLElement && n.dataset && "exportHide" in n.dataset),
    };
    const front = await toCanvas(host.querySelector<HTMLElement>('[data-face="front"]')!, opts);
    const back = await toCanvas(host.querySelector<HTMLElement>('[data-face="back"]')!, opts);
    return { front, back };
  } finally {
    root.unmount();
    host.remove();
  }
}

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error("Could not create the image"))), type, q));

/** Both faces on one canvas, front above back, on white (JPEG has no transparency). */
function stack(front: HTMLCanvasElement, back: HTMLCanvasElement, bg: string | null): HTMLCanvasElement {
  const gap = 48, pad = 40;
  const c = document.createElement("canvas");
  c.width = PX_W + pad * 2; c.height = PX_H * 2 + gap + pad * 2;
  const g = c.getContext("2d")!;
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
  g.drawImage(front, pad, pad); g.drawImage(back, pad, pad + PX_H + gap);
  return c;
}

/** Face on white, for JPEG inside the PDF. */
function flatten(face: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = face.width; c.height = face.height;
  const g = c.getContext("2d")!;
  g.fillStyle = "#FFFFFF"; g.fillRect(0, 0, c.width, c.height); g.drawImage(face, 0, 0);
  return c;
}

const pdfText = (s: string) => s.replace(/[^\x20-\x7E]/g, "?").replace(/([()\\])/g, "\\$1");

/** A minimal one-page A4 PDF holding the two card faces as JPEG images at 85.6 x 53.98 mm. */
async function buildPdf(front: HTMLCanvasElement, back: HTMLCanvasElement, title: string): Promise<Blob> {
  const jpgs = await Promise.all([flatten(front), flatten(back)].map(async c => new Uint8Array(await (await toBlob(c, "image/jpeg", 0.95)).arrayBuffer())));
  const pageW = 210 * MM, pageH = 297 * MM, cw = 85.6 * MM, ch = 53.98 * MM;
  const x = (pageW - cw) / 2, top = pageH - 40 * MM;
  const y1 = top - ch, y2 = y1 - 18 * MM - ch;
  const f = (n: number) => n.toFixed(2);
  // Thin grey cut marks at each corner of both cards.
  const marks = [y1, y2].map(y => [[x, y], [x + cw, y], [x, y + ch], [x + cw, y + ch]].map(([px, py]) => {
    const dx = px === x ? -1 : 1, dy = py === y ? -1 : 1;
    return `${f(px! + dx * 2 * MM)} ${f(py!)} m ${f(px! + dx * 7 * MM)} ${f(py!)} l ${f(px!)} ${f(py! + dy * 2 * MM)} m ${f(px!)} ${f(py! + dy * 7 * MM)} l`;
  }).join(" ")).join(" ");
  const content = [
    `BT /F1 14 Tf ${f(x)} ${f(pageH - 22 * MM)} Td (${pdfText(title)}) Tj ET`,
    `BT /F1 9 Tf ${f(x)} ${f(pageH - 28 * MM)} Td (Print at 100% \\(actual size\\). Cut along the corner marks, fold back to back and laminate.) Tj ET`,
    `BT /F1 8 Tf ${f(x)} ${f(y1 + ch + 3 * MM)} Td (FRONT) Tj ET`,
    `BT /F1 8 Tf ${f(x)} ${f(y2 + ch + 3 * MM)} Td (BACK) Tj ET`,
    `0.6 G 0.4 w ${marks} S`,
    `q ${f(cw)} 0 0 ${f(ch)} ${f(x)} ${f(y1)} cm /Im1 Do Q`,
    `q ${f(cw)} 0 0 ${f(ch)} ${f(x)} ${f(y2)} cm /Im2 Do Q`,
  ].join("\n");

  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (p: Uint8Array | string) => { const b = typeof p === "string" ? enc.encode(p) : p; parts.push(b); length += b.length; };
  const obj = (n: number, body: (Uint8Array | string)[]) => { offsets[n] = length; push(`${n} 0 obj\n`); body.forEach(push); push("\nendobj\n"); };

  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, ["<< /Type /Catalog /Pages 2 0 R >>"]);
  obj(2, ["<< /Type /Pages /Kids [3 0 R] /Count 1 >>"]);
  obj(3, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(pageW)} ${f(pageH)}] /Resources << /Font << /F1 4 0 R >> /XObject << /Im1 5 0 R /Im2 6 0 R >> >> /Contents 7 0 R >>`]);
  obj(4, ["<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]);
  jpgs.forEach((jpg, i) => obj(5 + i, [
    `<< /Type /XObject /Subtype /Image /Width ${PX_W} /Height ${PX_H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, "\nendstream"]));
  const c = enc.encode(content);
  obj(7, [`<< /Length ${c.length} >>\nstream\n`, c, "\nendstream"]);
  const xref = length;
  push(`xref\n0 8\n0000000000 65535 f \n`);
  for (let i = 1; i <= 7; i++) push(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
  push(`trailer\n<< /Size 8 /Root 1 0 R /Info << /Title (${pdfText(title)}) /Producer (PLU Mobi) >> >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}

export async function downloadCard(member: any, signature: string | null, format: "png" | "pdf"): Promise<void> {
  const d = readMember(member);
  const base = "PLU-card-" + (d.pcNumber || "member").replace(/[^A-Za-z0-9-]/g, "");
  const { front, back } = await renderFaces(member, signature);
  if (format === "png") {
    save(await toBlob(stack(front, back, null), "image/png"), base + ".png");
  } else {
    save(await buildPdf(front, back, `Patriotic League of Uganda - membership card ${d.pcNumber || ""}`.trim()), base + ".pdf");
  }
}
