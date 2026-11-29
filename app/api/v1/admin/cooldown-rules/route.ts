// GET /api/v1/admin/cooldown-rules — Liste aller Regeln

import { sql } from "drizzle-orm";
import { hostDbAuswahl } from "@/lib/db/dbAuswahl";
import { HttpError } from "@/lib/http/errors";
import { requireAdmin } from "@/lib/auth/session";
import { ok, withErrorHandler } from "@/lib/http/response";

export async function GET(req: Request) {
  return withErrorHandler(async () => {
    const host = req.headers.get("host");

    if (!host) {
      throw new HttpError(400, "HOST_REQUIRED", "Host fehlt");
    }

    const anfrageDb = hostDbAuswahl(host);

    await requireAdmin(anfrageDb);
    const result = await anfrageDb.execute<{
      id: string;
      action_type: string;
      result: string | null;
      duration_days: number;
      updated_at: string;
    }>(sql`
      SELECT id, action_type, result, duration_days, updated_at
      FROM cooldown_rule
      ORDER BY action_type, result NULLS FIRST
    `);
    return ok({
      items: result.rows.map((r) => ({
        id: r.id,
        action_type: r.action_type,
        result: r.result,
        duration_days: r.duration_days,
        updated_at: r.updated_at,
      })),
    });
  });
}
