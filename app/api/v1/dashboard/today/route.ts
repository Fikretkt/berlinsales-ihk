// GET /api/v1/dashboard/today
// Liefert die Tagesansicht für den angemeldeten Vertriebsmitarbeiter.

import { requireUser } from "@/lib/auth/session";
import { getEmployeeTodayDashboard } from "@/lib/dashboard/today";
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

    const data = await getEmployeeTodayDashboard(
      user.companyId,
      user.id,
      anfrageDb,
      user.name,
    );

    return ok(data);
  });
}
