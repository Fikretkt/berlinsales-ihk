import { NextRequest } from "next/server";
import { z } from "zod";
import { overviewReport } from "@/lib/reports/queries";
import { requireUser } from "@/lib/auth/session";
import { ok, withErrorHandler, validationFailed } from "@/lib/http/response";
import { hostDbAuswahl } from "@/lib/db/dbAuswahl";
import { HttpError } from "@/lib/http/errors";

const schema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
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

    if (!parsed.success) {
      return validationFailed(
        "from/to fehlen oder ungültig",
      );
    }

    const result = await overviewReport(
      user.companyId,
      new Date(parsed.data.from),
      new Date(parsed.data.to),
      anfrageDb,
    );

    return ok(result);
  });
}