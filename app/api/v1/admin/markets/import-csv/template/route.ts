import { buildCsvTemplate } from "@/lib/csv/import";
import { requireAdmin } from "@/lib/auth/session";
import { hostDbAuswahl } from "@/lib/db/dbAuswahl";
import { HttpError } from "@/lib/http/errors";
import { withErrorHandler } from "@/lib/http/response";

export async function GET(req: Request) {
  return withErrorHandler(async () => {
    const host = req.headers.get("host");

    if (!host) {
      throw new HttpError(400, "HOST_REQUIRED", "Host fehlt");
    }

    const anfrageDb = hostDbAuswahl(host);

    await requireAdmin(anfrageDb);
    const text = buildCsvTemplate();
    return new Response(text, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="itmart-vorlage.csv"',
      },
    });
  });
}
