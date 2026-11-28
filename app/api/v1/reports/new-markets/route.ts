import { NextRequest } from "next/server";
import { z } from "zod";
import { newMarketsReport } from "@/lib/reports/queries";
import { requireUser } from "@/lib/auth/session";
import { ok, withErrorHandler } from "@/lib/http/response";
import { hostDbAuswahl } from "@/lib/db/dbAuswahl";
import { HttpError } from "@/lib/http/errors";

const schema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional(),
});

export async function GET(req: NextRequest) {
  return withErrorHandler(async () => {
    const host = req.headers.get("host");

    if (!host) {
      throw new HttpError(400, "HOST_REQUIRED", "Host fehlt");
    }

    const anfrageDb = hostDbAuswahl(host);
    const user = await requireUser(anfrageDb);

    const parsed = schema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const days = parsed.success
      ? parsed.data.days ?? 30
      : 30;

    const items = await newMarketsReport(
      user.companyId,
      anfrageDb,
      days,
    );

    return ok({ items, days });
  });
}