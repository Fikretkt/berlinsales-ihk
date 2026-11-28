// GET /api/v1/admin/dashboard
// Liefert die Management-Ansicht für den aktuellen Vertriebsbereich.

import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { getManagementDashboard } from "@/lib/dashboard/management";
import type { ManagementPeriodKey } from "@/lib/dashboard/management-types";
import { ok, withErrorHandler, validationFailed } from "@/lib/http/response";
import { hostDbAuswahl } from "@/lib/db/dbAuswahl";
import { HttpError } from "@/lib/http/errors";

const querySchema = z.object({
  period: z.enum(["today", "week", "month", "30d"]).optional(),
});

export async function GET(req: NextRequest) {
  return withErrorHandler(async () => {
    const host = req.headers.get("host");

    if (!host) {
      throw new HttpError(400, "HOST_REQUIRED", "Host fehlt");
    }

    const anfrageDb = hostDbAuswahl(host);
    const admin = await requireAdmin(anfrageDb);

    const parsed = querySchema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    if (!parsed.success) {
      return validationFailed(
        parsed.error.issues[0]?.message ?? "Ungültiger Zeitraum-Parameter",
        "period",
      );
    }

    const periodKey: ManagementPeriodKey =
      parsed.data.period ?? "week";

    const data = await getManagementDashboard(
      admin.companyId,
      anfrageDb,
      periodKey,
    );

    return ok(data);
  });
}