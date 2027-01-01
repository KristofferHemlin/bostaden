import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error";
import Fel from "@/app/error";
import { actionnyckel } from "@/lib/actionnyckel";

// docs/design.md, "Sidan finns inte, och när något gick fel" (2027-01-01).

const rad = (nar: string) => {
  const m = readFileSync(join(process.cwd(), "docs/design.md"), "utf8").match(new RegExp(`^\\| ${nar} \\| \\*"(.+?)"\\* \\| \\*(.+?)\\* \\|$`, "m"));
  if (!m) throw new Error(`Raden "${nar}" saknas i docs/design.md`);
  return { text: m[1], knapp: m[2] };
};
const visa = (error: Error) => {
  const s = renderToStaticMarkup(createElement(Fel, { error, reset: () => {} }));
  return { s, knapp: s.match(/<button[^>]*>(.*?)<\/button>/)?.[1] };
};

describe("felsidan", () => {
  it.each([
    ["Något gick fel", new Error("trasigt")],
    ["En ny version har lagts ut", new UnrecognizedActionError("finns inte")],
  ])("%s: lydelsen och knappen ur design.md", (nar, fel) => {
    const { s, knapp } = visa(fel);
    expect(s).toContain(`>${rad(nar).text}<`);
    expect(knapp).toBe(rad(nar).knapp);
  });
});

describe("actionnyckeln", () => {
  it("är 32 byte, lika varje gång, olika per hemlighet och avslöjar den inte", () => {
    const n = actionnyckel("hemlig")!;
    expect(Buffer.from(n, "base64")).toHaveLength(32);
    expect(actionnyckel("hemlig")).toBe(n);
    expect(actionnyckel("annan")).not.toBe(n);
    expect(actionnyckel(undefined)).toBeUndefined();
  });
});
