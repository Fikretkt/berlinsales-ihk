// POST /api/v1/auth/reset-request — Passwort vergessen.
// Die Antwort zeigt nicht, ob die E-Mail-Adresse existiert.

import { NextRequest } from "next/server";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import {
  hostBereich,
  dbAuswahl,
  bereichBasisUrl,
} from "@/lib/db/dbAuswahl";
import { user as userTable } from "@/lib/db/schema";
import { createToken, invalidateActiveTokens } from "@/lib/auth/tokens";
import { sendMail } from "@/lib/email/send";
import { passwordReset } from "@/lib/email/templates";
import { HttpError } from "@/lib/http/errors";
import { ok, withErrorHandler } from "@/lib/http/response";

const schema = z.object({
  email: z.string().email().toLowerCase(),
});

export async function POST(req: NextRequest) {
  return withErrorHandler(async () => {
    const host = req.headers.get("host");

    if (!host) {
      throw new HttpError(400, "HOST_REQUIRED", "Host fehlt");
    }

    const bereich = hostBereich(host);
    const anfrageDb = dbAuswahl(bereich);
    const basisUrl = bereichBasisUrl(bereich);

    const body = await req.json().catch(() => null);
    const parsed = schema.safeParse(body);

    // Gleiche Antwort bei ungültigen oder unbekannten E-Mail-Adressen.
    if (!parsed.success) return ok({ sent: true });

    const rows = await anfrageDb
      .select({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
      })
      .from(userTable)
      .where(
        and(
          eq(userTable.email, parsed.data.email),
          eq(userTable.active, true),
        ),
      )
      .limit(1);

    const u = rows[0];

    if (u) {
      // Vorherige Reset-Tokens im aktuellen Bereich ungültig machen.
      await invalidateActiveTokens(anfrageDb, u.id, "reset");

      const { rawToken } = await createToken(
        anfrageDb,
        u.id,
        "reset",
      );

      // Der Link verwendet die Adresse des aktuellen Vertriebsbereichs.
      const resetUrl =
        `${basisUrl}/auth/reset-confirm?token=${encodeURIComponent(rawToken)}`;

      const tpl = passwordReset({
        appUrl: basisUrl,
        recipientName: u.name,
        resetUrl,
      });

      await sendMail({ to: u.email, ...tpl });
    }

    return ok({ sent: true });
  });
}
