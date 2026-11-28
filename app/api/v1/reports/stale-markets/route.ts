import { staleMarkets } from "@/lib/reports/queries";
import { requireUser } from "@/lib/auth/session";
import { ok, withErrorHandler } from "@/lib/http/response";

import { hostDbAuswahl } from "@/lib/db/dbAuswahl";
import { HttpError } from "@/lib/http/errors";

export async function GET(req: Request) {
  return withErrorHandler(async () => {
    const host = req.headers.get("host");
    if (!host) {
      throw new HttpError(400, "HOST_REQUIRED", "Host fehlt");
    }

    const anfrageDb = hostDbAuswahl(host);
    const user = await requireUser(anfrageDb);
    const items = await staleMarkets(user.companyId, anfrageDb);
    return ok({ items });
  });
}
