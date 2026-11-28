import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { ok, validationFailed, withErrorHandler } from "@/lib/http/response";
import { permanentlyDeleteMarket } from "@/lib/markets/delete";
import { hostDbAuswahl } from "@/lib/db/dbAuswahl";
import { HttpError } from "@/lib/http/errors";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorHandler(async () => {
    const host = req.headers.get("host");

    if (!host) {
      throw new HttpError(400, "HOST_REQUIRED", "Host fehlt");
    }

    const anfrageDb = hostDbAuswahl(host);
    const admin = await requireAdmin(anfrageDb);

    const { id } = await params;

    if (!z.string().uuid().safeParse(id).success) {
      return validationFailed("Ungültige Kunden-ID");
    }

    await permanentlyDeleteMarket(id, admin, anfrageDb);

    return ok({ deleted: true });
  });
}