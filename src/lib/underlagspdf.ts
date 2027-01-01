"use client";

// Sammanställning.pdf i underlaget (docs/design.md, "Fliken Underlag"): kopet,
// forsaljningen och alla kostnader per ar. Inget avdrag raknas har, och
// pdf:en sager det. Byggs i webblasaren med pdf-lib, som bilagepaketet.
//
// Helvetica i pdf-lib kan bara WinAnsi. Anteckningen ar anvandarens egen text
// och kan innehalla en emoji eller ett smalt mellanslag, och drawText kastar da
// – sa varje text gar genom rensa() forst.

import { PageSizes, PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formateraKronor } from "@/lib/format";
import { TJANSTENS_NAMN } from "@/lib/kontakt";
import { formateraAndel } from "@/lib/samagande";
import { GALLER_HELA_BOSTADEN, dateratEfterRad } from "@/lib/underlag-text";
import type { Underlagskvitto, Underlagsvy } from "@/lib/underlaget";

const [BREDD, HOJD] = PageSizes.A4;
const MARGIN = 42;
const HOGER = BREDD - MARGIN;
const TEXT = rgb(0.13, 0.13, 0.13);
const DAMPAD = rgb(0.42, 0.42, 0.42);
const LINJE = rgb(0.82, 0.8, 0.77);

const X_VAD = MARGIN + 68;
const X_KVITTOT = HOGER - 90;
const VAD_BREDD = X_KVITTOT - 80 - X_VAD;

export interface Pdfdata {
  underlag: Underlagsvy;
  bostad: { namn: string; ort: string | null; form: string; identifiering: [string, string] | null };
  /** Kvitton utan fil, sa att den som letar i mapparna vet. */
  utan_fil: string[];
  skapad: string;
}

export const PDF_INLEDNING =
  "Kostnader sparade för bostaden. Det är inte uträknat vad som får dras av. Vilka kostnader som ger avdrag avgörs av vad som gjordes och när.";
export const PDF_OCKSA =
  "Köpkostnader som lagfart och pantbrev, försäljningsutgifter som mäklararvode och ett tidigare uppskov påverkar också vinsten.";
export const PDF_OCKSA_BOSTADSRATT =
  "Köpkostnader som pantbrev, försäljningsutgifter som mäklararvode och ett tidigare uppskov påverkar också vinsten. Föreningens belopp står i kontrolluppgiften KU55.";
export const PDF_KOLUMN_KVITTOT = "Kvittot";
export const PDF_KOLUMN_KOSTNAD = "Kostnad";
export const PDF_KOSTNAD_FORKLARING =
  "Kostnad är kvittots summa utan ROT, grön teknik, försäkringsersättning, bidrag du har skrivit in i appen och det som inte hörde till bostaden. Har du fått något annat bidrag från stat eller kommun ska det också räknas bort.";
export const PDF_INTE_MED = "Inte med i summan";
export const PDF_UTAN_BELOPP = "Saknar belopp";
export const PDF_INGEN_FIL = "Ingen fil sparad";

/** Tecknen WinAnsi har utover Latin-1. */
const WINANSI_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
export function rensa(text: string): string {
  return [...text.normalize("NFC").replace(/[\u2000-\u200a\u202f\u205f\u3000]/g, "\u00a0").replace(/\u2212/g, "-").replace(/\s*[\r\n\t]+\s*/g, " ")]
    .filter((t) => {
      const k = t.codePointAt(0) as number;
      return (k >= 0x20 && k <= 0x7e) || (k >= 0xa0 && k <= 0xff) || WINANSI_EXTRA.includes(t);
    })
    .join("")
    .trim();
}

function bryt(font: PDFFont, text: string, storlek: number, max: number): string[] {
  const rader: string[] = [];
  let rad = "";
  for (let ord of text.split(" ")) {
    // Ett ord som inte ryms pa en egen rad delas, hellre an att rinna over beloppen.
    while (font.widthOfTextAtSize(ord, storlek) > max) {
      let n = ord.length - 1;
      while (n > 1 && font.widthOfTextAtSize(ord.slice(0, n), storlek) > max) n--;
      if (rad) rader.push(rad);
      rad = "";
      rader.push(ord.slice(0, n));
      ord = ord.slice(n);
    }
    const forsok = rad ? `${rad} ${ord}` : ord;
    if (rad && font.widthOfTextAtSize(forsok, storlek) > max) {
      rader.push(rad);
      rad = ord;
    } else rad = forsok;
  }
  if (rad) rader.push(rad);
  return rader;
}

export async function byggUnderlagspdf(data: Pdfdata): Promise<Uint8Array> {
  const { underlag: u, bostad } = data;
  const doc = await PDFDocument.create();
  doc.setTitle(`Underlag ${rensa(bostad.namn)}`);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fet = await doc.embedFont(StandardFonts.HelveticaBold);
  let sida: PDFPage = doc.addPage([BREDD, HOJD]);
  let y = HOJD - MARGIN - 12;

  const skriv = (t: string, x: number, s: number, opt: { fet?: boolean; farg?: typeof TEXT; hoger?: boolean } = {}) => {
    const f = opt.fet ? fet : font;
    const r = rensa(t);
    sida.drawText(r, { x: opt.hoger ? x - f.widthOfTextAtSize(r, s) : x, y, size: s, font: f, color: opt.farg ?? TEXT });
  };
  const plats = (h: number) => {
    if (y - h >= MARGIN + 16) return false;
    sida = doc.addPage([BREDD, HOJD]);
    y = HOJD - MARGIN - 10;
    return true;
  };
  const linje = () =>
    sida.drawLine({ start: { x: MARGIN, y }, end: { x: HOGER, y }, thickness: 0.6, color: LINJE });
  const stycke = (t: string, s: number, farg = DAMPAD) => {
    for (const r of bryt(font, rensa(t), s, HOGER - MARGIN)) {
      plats(s + 4);
      skriv(r, MARGIN, s, { farg });
      y -= s + 4;
    }
  };

  skriv("Underlag", MARGIN, 24, { fet: true });
  y -= 20;
  skriv(bostad.namn, MARGIN, 13, { farg: DAMPAD });
  y -= 30;

  const uppgift = (etikett: string, varde: string) => {
    plats(18);
    skriv(etikett, MARGIN, 11, { farg: DAMPAD });
    const rader = bryt(font, rensa(varde), 11, HOGER - MARGIN - 150);
    rader.forEach((r, i) => {
      if (i > 0) y -= 14;
      skriv(r, MARGIN + 150, 11);
    });
    y -= 18;
  };
  if (bostad.ort) uppgift("Ort", bostad.ort);
  uppgift("Upplåtelseform", bostad.form);
  if (bostad.identifiering) uppgift(...bostad.identifiering);
  const pris = (p: number | null) => (p === null ? "" : `, ${formateraKronor(p)}`);
  uppgift(
    u.kopt.andel === null ? "Köpt" : "Andelen köpt",
    `${u.kopt.andel === null ? "" : `${formateraAndel(u.kopt.andel)} `}${u.kopt.datum}${pris(u.kopt.pris)}`,
  );
  uppgift(
    u.salt.andel === null ? "Såld" : "Andelen såld",
    `${u.salt.andel === null ? "" : `${formateraAndel(u.salt.andel)}${u.salt.kopare ? ` till ${u.salt.kopare}` : ""} `}${u.salt.datum}${pris(u.salt.pris)}`,
  );
  if (u.kopkostnader !== null) uppgift("Köpkostnader", formateraKronor(u.kopkostnader));
  if (u.forsaljningsutgifter !== null) uppgift("Försäljningsutgifter", formateraKronor(u.forsaljningsutgifter));
  if (u.andel !== null && u.andel < 100 && u.salt.andel === null) uppgift("Din andel", formateraAndel(u.andel));
  uppgift(`Skapat i ${TJANSTENS_NAMN}`, data.skapad);
  y -= 8;
  stycke(PDF_INLEDNING, 10.5);
  if (u.delad) {
    y -= 4;
    stycke(GALLER_HELA_BOSTADEN, 10.5, TEXT);
  }
  y -= 14;

  const tabellhuvud = () => {
    skriv("Datum", MARGIN, 9, { farg: DAMPAD });
    skriv("Vad", X_VAD, 9, { farg: DAMPAD });
    skriv(PDF_KOLUMN_KVITTOT, X_KVITTOT, 9, { farg: DAMPAD, hoger: true });
    skriv(PDF_KOLUMN_KOSTNAD, HOGER, 9, { farg: DAMPAD, hoger: true });
    y -= 6;
    linje();
    y -= 15;
  };

  const utanFil = new Set(data.utan_fil);
  const rad = (k: Underlagskvitto, medKostnad: boolean) => {
    const namn = bryt(font, rensa(k.namn) || "Kvitto", 10, VAD_BREDD).slice(0, 3);
    const under = [k.leverantor, ...k.avgar, k.notering, utanFil.has(k.id) ? PDF_INGEN_FIL : null]
      .filter((t): t is string => t !== null)
      .flatMap((t) => bryt(font, rensa(t), 8.5, VAD_BREDD));
    if (plats(namn.length * 13 + under.length * 11 + 6)) tabellhuvud();
    skriv(k.datum ?? "–", MARGIN, 10);
    if (k.belopp !== null) skriv(formateraKronor(k.belopp), X_KVITTOT, 10, { hoger: true, farg: DAMPAD });
    if (medKostnad) skriv(formateraKronor(k.kostnad), HOGER, 10, { hoger: true });
    for (const r of namn) {
      skriv(r, X_VAD, 10);
      y -= 13;
    }
    for (const r of under) {
      skriv(r, X_VAD, 8.5, { farg: DAMPAD });
      y -= 11;
    }
    y -= 6;
  };
  const avsnitt = (rubrik: string, kvitton: Underlagskvitto[], summa: number | null) => {
    plats(80);
    skriv(rubrik, MARGIN, 14, { fet: true });
    if (summa !== null) skriv(formateraKronor(summa), HOGER, 12, { fet: true, hoger: true });
    y -= 18;
    tabellhuvud();
    for (const k of kvitton) rad(k, summa !== null);
    y -= 12;
  };

  for (const a of u.per_ar) avsnitt(a.ar === null ? "Utan datum" : String(a.ar), a.kvitton, a.belopp);

  plats(60);
  linje();
  y -= 20;
  skriv("Totalt", MARGIN, 13, { fet: true });
  skriv(formateraKronor(u.totalt), HOGER, 13, { fet: true, hoger: true });
  y -= 18;
  stycke(PDF_KOSTNAD_FORKLARING, 9);
  if (u.daterat_efter.length > 0) stycke(dateratEfterRad(u.daterat_efter.length), 9);
  y -= 6;
  stycke(u.deklaration.blankett === "K6" ? PDF_OCKSA_BOSTADSRATT : PDF_OCKSA, 9);
  y -= 18;

  if (u.utan_belopp.length > 0) avsnitt(PDF_UTAN_BELOPP, u.utan_belopp, null);
  if (u.inte_med.length > 0) avsnitt(PDF_INTE_MED, u.inte_med, null);

  const sidor = doc.getPages();
  sidor.forEach((s, i) => {
    const t = `${i + 1} av ${sidor.length}`;
    s.drawText(t, { x: HOGER - font.widthOfTextAtSize(t, 8.5), y: 24, size: 8.5, font, color: DAMPAD });
  });
  return doc.save();
}
