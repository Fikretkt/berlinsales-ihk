// GET /api/v1/auth/setup — Token prüfen
// POST /api/v1/auth/setup — Passwort setzen und Benutzer anmelden

import { NextRequest } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { hostDbAuswahl } from "@/lib/db/dbAuswahl";
import { user as userTable, auditLog } from "@/lib/db/schema";
import { hashPassword, MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { verifyToken, consumeToken } from "@/lib/auth/tokens";
import { AUDIT_EVENTS } from "@/lib/audit/events";
import { signIn } from "@/auth";
import { HttpError } from "@/lib/http/errors";
import {
  fail,
  ok,
  validationFailed,
  withErrorHandler,
} from "@/lib/http/response";

export async function GET(req: NextRequest) {
  return withErrorHandler(async () => {
    const host = req.headers.get("host");

    if (!host) {
      throw new HttpError(400, "HOST_REQUIRED", "Host fehlt");
    }

    const anfrageDb = hostDbAuswahl(host);

    const token = req.nextUrl.searchParams.get("token");

    if (!token) return validationFailed("Token fehlt");

    const verified = await verifyToken(anfrageDb, token, "setup");

    if (!verified) {
      return fail({
        code: "TOKEN_INVALID",
        message: "Link ist abgelaufen oder ungültig",
      }, 410);
    }

    return ok({ valid: true });
  });
}

const postSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(
    MIN_PASSWORD_LENGTH,
    `Passwort muss mindestens ${MIN_PASSWORD_LENGTH} Zeichen lang sein`,
  ),
});

export async function POST(req: NextRequest) {
  return withErrorHandler(async () => {
    const host = req.headers.get("host");

    if (!host) {
      throw new HttpError(400, "HOST_REQUIRED", "Host fehlt");
    }

    const anfrageDb = hostDbAuswahl(host);

    const body = await req.json().catch(() => null);
    const parsed = postSchema.safeParse(body);

    if (!parsed.success) {
      return validationFailed(
        parsed.error.issues[0]?.message ?? "Eingabe ungültig",
        "password",
      );
    }

    const verified = await verifyToken(
      anfrageDb,
      parsed.data.token,
      "setup",
    );

    if (!verified) {
      return fail({
        code: "TOKEN_INVALID",
        message: "Link ist abgelaufen oder ungültig",
      }, 410);
    }

    const passwordHash = await hashPassword(parsed.data.password);

    const targetUser = await anfrageDb
      .select({ companyId: userTable.companyId })
      .from(userTable)
      .where(eq(userTable.id, verified.userId))
      .limit(1);

    if (!targetUser[0]) {
      return fail({
        code: "TOKEN_INVALID",
        message: "Link ist ungültig",
      }, 410);
    }

    // Passwort, Token und Audit-Log gehören zur gleichen Datenbank.
    await anfrageDb.transaction(async (tx) => {
      await tx
        .update(userTable)
        .set({ passwordHash })
        .where(eq(userTable.id, verified.userId));

      await consumeToken(tx, verified.id);

      await tx.insert(auditLog).values({
        companyId: targetUser[0]!.companyId,
        userId: verified.userId,
        event: AUDIT_EVENTS.USER_ACTIVATED,
        payload: { via: "setup_token" },
      });
    });

    const rows = await anfrageDb
      .select({ email: userTable.email })
      .from(userTable)
      .where(eq(userTable.id, verified.userId))
      .limit(1);

    const email = rows[0]?.email;

    if (email) {
      try {
        await signIn("credentials", {
          email,
          password: parsed.data.password,
          redirect: false,
        });
      } catch {
        // Der Benutzer kann sich auch manuell anmelden.
      }
    }

    return ok({ activated: true });
  });
}
