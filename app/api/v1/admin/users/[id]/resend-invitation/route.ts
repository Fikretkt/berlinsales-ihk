import { NextRequest } from "next/server";
import { z } from "zod";
import { resendInvitation } from "@/lib/users/admin";
import { requireAdmin } from "@/lib/auth/session";
import {
  ok,
  withErrorHandler,
  validationFailed,
} from "@/lib/http/response";
import {
  hostBereich,
  dbAuswahl,
  bereichBasisUrl,
} from "@/lib/db/dbAuswahl";
import { HttpError } from "@/lib/http/errors";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorHandler(async () => {
    const host = req.headers.get("host");

    if (!host) {
      throw new HttpError(400, "HOST_REQUIRED", "Host fehlt");
    }

    const bereich = hostBereich(host);
    const anfrageDb = dbAuswahl(bereich);
    const admin = await requireAdmin(anfrageDb);

    const { id } = await params;

    if (!z.string().uuid().safeParse(id).success) {
      return validationFailed("Ungültige Benutzer-ID");
    }

    const basisUrl = bereichBasisUrl(bereich);

    const res = await resendInvitation(
      id,
      admin,
      anfrageDb,
      basisUrl,
    );

    return ok({
      email_sent: res.emailSent,
      email_error: res.emailError,
    });
  });
}