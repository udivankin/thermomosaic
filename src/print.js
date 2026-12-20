import { MONO } from "./layout";
// Print in a separate document so browser UI and editor styles never affect
// pagination. Each page uses the same millimetre coordinates as the PDF.
export function printPages(pages) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText =
    "position:fixed;left:-200vw;top:0;width:1px;height:1px;border:none";
  document.body.append(frame);
  try {
    const doc = frame.contentDocument,
      win = frame.contentWindow;
    const style = doc.createElement("style");
    const { W, H } = pages[0];
    style.textContent = `@page{size:${W}mm ${H}mm;margin:0}body{margin:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}
    section{position:relative;width:${W}mm;height:${H - 0.2}mm;break-after:page;overflow:hidden}
    section:last-child{break-after:auto}canvas,svg{position:absolute;left:0;top:0}`;
    doc.head.append(style);
    for (const page of pages) {
      const section = doc.createElement("section");
      for (const img of page.imgs) {
        img.canvas.style.cssText = `left:${img.xmm}mm;top:${img.ymm}mm;width:${img.wmm}mm;height:${img.hmm}mm`;
        section.append(img.canvas);
      }
      // Only generated numbers and palette constants enter this SVG.
      section.insertAdjacentHTML(
        "beforeend",
        `<svg width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}" font-family="${MONO}">${page.ops}</svg>`,
      );
      doc.body.append(section);
    }
    win.onafterprint = () => setTimeout(() => frame.remove(), 0);
    win.print();
    setTimeout(() => frame.remove(), 300000);
  } catch (error) {
    frame.remove();
    throw error;
  }
}
