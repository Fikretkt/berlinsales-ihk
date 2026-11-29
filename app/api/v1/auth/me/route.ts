// GET /api/v1/auth/me — Daten des angemeldeten Benutzers.

import { auth } from "@/auth";
import { and, eq } from "drizzle-orm";
import { hostBereich, dbAuswahl } from "@/lib/db/dbAuswahl";
import { user as userTable, company as companyTable } from "@/lib/db/schema";
import { HttpError } from "@/lib/http/errors";
import { fail, ok, withErrorHandler } from "@/lib/http/response";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  return withErrorHandler(async () => {
    const host = req.headers.get("host");

    if (!host) {
      throw new HttpError(400, "HOST_REQUIRED", "Host fehlt");
    }

    const bereich = hostBereich(host);
    const anfrageDb = dbAuswahl(bereich);

    const session = await auth();

    if (!session?.user?.id) {
      return fail({
        code: "NOT_AUTHENTICATED",
        message: "Nicht eingeloggt",
      }, 401);
    }

    const sessionBereich = (
      session.user as { bereich?: "internal" | "external" }
    ).bereich;

    // Die Session muss zum aktuellen Vertriebsbereich gehören.
    if (
      sessionBereich !== bereich ||
      !UUID_REGEX.test(session.user.id)
    ) {
      return fail({
        code: "NOT_AUTHENTICATED",
        message: "Ungültige Session",
      }, 401);
    }

    const rows = await anfrageDb
      .select({
        id: userTable.id,
        email: userTable.email,
        name: userTable.name,
        role: userTable.role,
        companyId: userTable.companyId,
        companyName: companyTable.name,
      })
      .from(userTable)
      .innerJoin(
        companyTable,
        eq(companyTable.id, userTable.companyId),
      )
      .where(
        and(
          eq(userTable.id, session.user.id),
          eq(userTable.active, true),
        ),
      )
      .limit(1);

    const u = rows[0];

    if (!u) {
      return fail({
        code: "NOT_AUTHENTICATED",
        message: "Nicht eingeloggt",
      }, 401);
    }

    return ok({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      company: {
        id: u.companyId,
        name: u.companyName,
      },
    });
  });
}
