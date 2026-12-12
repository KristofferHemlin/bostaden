// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { Landningssida } from "@/app/landningssida";

// Den klistrade knappen pa telefon (docs/design.md, Landningssidan): syns nar
// hjaltens knapp har rullat ut ur bilden, och doljs igen nar slutbandet eller
// sidfoten syns. Medan den ar dold ar den dold for upplasare och tangentbord.
//
// jsdom raknar ingen layout, sa IntersectionObserver ersatts av en som provet
// sjalv styr: provet sager vilka element som syns, och komponenten far samma
// poster som webblasaren hade gett den. Att den bara syns under md: ar en
// fraga om CSS och mats i Chrome (tester/landningssida-layout.test.ts).

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Anrop = (poster: { target: Element; isIntersecting: boolean }[]) => void;
const observatorer: { anrop: Anrop; mal: Element[] }[] = [];

class FalskObservator {
  private post: { anrop: Anrop; mal: Element[] };
  constructor(anrop: Anrop) {
    this.post = { anrop, mal: [] };
    observatorer.push(this.post);
  }
  observe(el: Element) {
    this.post.mal.push(el);
  }
  disconnect() {
    this.post.mal = [];
  }
  unobserve() {}
  takeRecords() {
    return [];
  }
}

/** Sager till varje observator som tittar pa elementet att det syns eller inte. */
function synlig(el: Element, syns: boolean) {
  for (const o of observatorer) if (o.mal.includes(el)) o.anrop([{ target: el, isIntersecting: syns }]);
}

let stada: (() => Promise<void>) | null = null;
afterEach(async () => {
  await stada?.();
  stada = null;
  observatorer.length = 0;
});

async function rendera() {
  (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = FalskObservator;
  const behallare = document.createElement("div");
  document.body.appendChild(behallare);
  const rot = createRoot(behallare);
  await act(async () => rot.render(Landningssida()));
  stada = async () => {
    await act(async () => rot.unmount());
    behallare.remove();
  };
  const klister = behallare.querySelector("[data-klister]")!;
  return {
    klister,
    lank: klister.querySelector("a")!,
    hjalten: behallare.querySelector("[data-hjaltens-knapp]")!,
    slutet: behallare.querySelector("section[data-dolj-klister]")!,
    sidfoten: behallare.querySelector("footer[data-dolj-klister]")!,
  };
}

const lage = (k: Element, l: Element) => ({
  syns: k.hasAttribute("data-syns"),
  ariaHidden: k.getAttribute("aria-hidden"),
  tabindex: l.getAttribute("tabindex"),
});
const DOLD = { syns: false, ariaHidden: "true", tabindex: "-1" };
const SYNS = { syns: true, ariaHidden: "false", tabindex: null };

describe("den klistrade knappen följer hjältens knapp", () => {
  it("dold medan hjältens knapp syns, synlig när den rullat ut, dold igen vid slutet och sidfoten", async () => {
    const { klister, lank, hjalten, slutet, sidfoten } = await rendera();
    expect(slutet, "slutbandet är märkt").not.toBeNull();
    expect(sidfoten, "sidfoten är märkt").not.toBeNull();
    expect(lage(klister, lank)).toEqual(DOLD);

    await act(async () => synlig(hjalten, true));
    expect(lage(klister, lank)).toEqual(DOLD);

    await act(async () => synlig(hjalten, false));
    expect(lage(klister, lank)).toEqual(SYNS);

    await act(async () => synlig(slutet, true));
    expect(lage(klister, lank)).toEqual(DOLD);

    await act(async () => synlig(slutet, false));
    await act(async () => synlig(sidfoten, true));
    expect(lage(klister, lank)).toEqual(DOLD);

    await act(async () => synlig(sidfoten, false));
    expect(lage(klister, lank)).toEqual(SYNS);

    // Tillbaka upp: hjaltens knapp syns igen.
    await act(async () => synlig(hjalten, true));
    expect(lage(klister, lank)).toEqual(DOLD);
  });
});
