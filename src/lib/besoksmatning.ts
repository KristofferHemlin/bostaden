// Besoksmatningen pa de publika sidorna: Vercel Web Analytics, utan kakor,
// beslutat av Kristoffer 2026-12-22. Den ar till for att se vilka sidor som
// lases, varifran besokarna kommer och om de gar vidare till registreringen.
//
// Tva sparrar, sa att inget fran appen nar Vercels matning:
//   1. Skriptet laggs bara ut for den som inte ar inloggad (src/app/layout.tsx).
//   2. Varje handelse passerar FILTRET nedan i webblasaren innan den skickas.
//      Bara de sokbara sidorna (SOKBARA_SIDOR i src/lib/publika-sidor.ts)
//      slapps igenom, och adressens sokparametrar tas bort utom utm_*. En
//      handelse for en annan sida skickas inte alls. Det ar en vitlista: en
//      ny inloggad vy blir aldrig matt av misstag.
//
// Filtret ar skrivet som text, eftersom det ar den texten som hamnar i sidan.
// tester/besoksmatning.test.ts kor just den texten, inte en kopia av den.
//
// Skriptet hamtas fran appens egen doman (/_vercel/insights/), som Vercel
// lagger till nar Web Analytics slas pa for projektet. Ar det inte paslaget
// svarar adressen 404 och ingenting matts.

export const SKRIPTETS_ADRESS = "/_vercel/insights/script.js";

/**
 * Funktionen som Vercels skript anropar med varje handelse ({ type, url }).
 * Returnerar handelsen med rensad adress, eller null sa att den inte skickas.
 * Skriven i ES5 utan beroenden, eftersom den laggs in i sidan som den star.
 */
export function filtretsKallkod(sidor: readonly string[]): string {
  return `function (h) {
  try {
    var sidor = ${JSON.stringify(sidor)};
    var u = new URL(h.url);
    if (sidor.indexOf(u.pathname) === -1) return null;
    var behall = [];
    u.searchParams.forEach(function (v, k) { if (k.indexOf("utm_") === 0) behall.push([k, v]); });
    u.search = "";
    for (var i = 0; i < behall.length; i++) u.searchParams.append(behall[i][0], behall[i][1]);
    u.hash = "";
    var ut = {};
    for (var n in h) ut[n] = h[n];
    ut.url = u.toString();
    return ut;
  } catch (e) {
    return null;
  }
}`;
}

/** Koet och filtret, i den ordning Vercels skript vantar sig: koet forst. */
export function koOchFilter(sidor: readonly string[]): string {
  return `window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
window.va("beforeSend", ${filtretsKallkod(sidor)});`;
}
