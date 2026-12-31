// Webblasarens del av nedladdningarna: hamta alla filer, och lamna over en
// fardig fil. Delas av bilagorna i installningarna och underlaget. Filerna
// hamtas direkt fran Storage, och `saknade` sager vilka som inte kom fram –
// en fil med hal i far aldrig levereras tyst.

const SAMTIDIGA_HAMTNINGAR = 4;

export async function hamtaAllaFiler(
  filer: { sokvag: string; url: string }[],
  uppdateraFramsteg: (klara: number) => void,
): Promise<{ ok: { sokvag: string; svar: Response }[]; saknade: string[] }> {
  const ok: { sokvag: string; svar: Response }[] = [];
  const saknade: string[] = [];
  let klara = 0;
  let nasta = 0;

  async function arbetare() {
    for (;;) {
      const index = nasta++;
      if (index >= filer.length) return;
      const fil = filer[index];
      try {
        const svar = await fetch(fil.url);
        if (!svar.ok) throw new Error(String(svar.status));
        ok.push({ sokvag: fil.sokvag, svar });
      } catch {
        saknade.push(fil.sokvag);
      } finally {
        klara += 1;
        uppdateraFramsteg(klara);
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(SAMTIDIGA_HAMTNINGAR, filer.length) }, arbetare),
  );
  return { ok, saknade };
}

export function laddaNerBlob(blob: Blob, filnamn: string) {
  const url = URL.createObjectURL(blob);
  const lank = document.createElement("a");
  lank.href = url;
  lank.download = filnamn;
  lank.click();
  URL.revokeObjectURL(url);
}
