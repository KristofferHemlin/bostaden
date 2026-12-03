import { inflateSync } from "node:zlib";

/** Text pa sidorna i en PDF byggd med pdf-lib: dess innehallsstrommar
 *  packas upp och de hex-kodade textstrangarna avkodas (WinAnsi). */
/** WinAnsi skiljer sig fran latin1 i 0x80–0x9F, dar latin1 har osynliga
 *  styrtecken. Utan den har tabellen blev ett tankstreck i PDF:en ett tecken
 *  ingen sag, och ett prov som jamfor hela meningen foll pa det. Bara de
 *  tecken appens texter kan innehalla. */
const WIN_ANSI: Record<number, string> = {
  0x80: "€", 0x85: "…", 0x91: "‘", 0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•", 0x96: "–", 0x97: "—",
};

function winAnsi(bytes: Buffer): string {
  return [...bytes].map((b) => WIN_ANSI[b] ?? String.fromCharCode(b)).join("");
}

export async function pdfText(blob: Blob): Promise<string> {
  const bytes = Buffer.from(await blob.arrayBuffer());
  const binar = bytes.toString("latin1");
  const delar: string[] = [];
  const strom = /stream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = strom.exec(binar))) {
    const start = m.index + m[0].length;
    const slut = binar.indexOf("endstream", start);
    const ra = bytes.subarray(start, slut);
    let innehall: string;
    try {
      innehall = inflateSync(ra).toString("latin1");
    } catch {
      innehall = ra.toString("latin1");
    }
    for (const hex of innehall.matchAll(/<([0-9A-Fa-f]+)>\s*Tj/g)) {
      delar.push(winAnsi(Buffer.from(hex[1], "hex")));
    }
  }
  return delar.join("\n");
}
