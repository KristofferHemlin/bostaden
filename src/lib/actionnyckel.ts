// Server-actionernas nyckel. Next bygger varje actions id av den, och utan en
// fast nyckel far ett bygge en ny. Da kanner servern inte igen en sida som var
// oppen nar en ny version lades ut: sparandet foll och svaren forsvann (sett pa
// kvittobo.com 2027-01-01). Nyckeln harleds ur en hemlighet som redan finns i
// miljon, sa att den ar lika i varje bygge och aldrig star i repot.

import { createHmac } from "node:crypto";

/** 32 byte i base64, eller undefined utan hemlighet: da valjer Next sjalv. */
export function actionnyckel(hemlighet: string | undefined): string | undefined {
  return hemlighet ? createHmac("sha256", hemlighet).update("kvittobo-server-actions").digest("base64") : undefined;
}
