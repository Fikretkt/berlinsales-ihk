// Auth.js v5 mit Credentials Provider und JWT-Sessions.

import NextAuth, { type User as AuthUser } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { user as userTable } from "@/lib/db/schema";
import { verifyPassword } from "@/lib/auth/password";
import { authConfig } from "@/auth.config";
import {
  hostBereich,
  dbAuswahl,
  type DbBereich,
} from "@/lib/db/dbAuswahl";
import { HttpError } from "@/lib/http/errors";

const credentialsSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1),
});

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: {},
        password: {},
      },

      async authorize(credentials, request): Promise<AuthUser | null> {
        const parsed = credentialsSchema.safeParse(credentials);

        if (!parsed.success) return null;

        const { email, password } = parsed.data;
        const host = request.headers.get("host");

        if (!host) return null;

        let bereich: DbBereich;

        try {
          bereich = hostBereich(host);
        } catch (error) {
          if (error instanceof HttpError && error.status === 400) {
            return null;
          }

          throw error;
        }

        // Datenbank anhand des Vertriebsbereichs auswählen.
        const anfrageDb = dbAuswahl(bereich);

        const rows = await anfrageDb
          .select({
            id: userTable.id,
            email: userTable.email,
            name: userTable.name,
            role: userTable.role,
            companyId: userTable.companyId,
            passwordHash: userTable.passwordHash,
            active: userTable.active,
          })
          .from(userTable)
          .where(eq(userTable.email, email))
          .limit(1);

        const u = rows[0];

        if (!u || !u.passwordHash || !u.active) return null;

        const passwortGueltig = await verifyPassword(
          password,
          u.passwordHash,
        );

        if (!passwortGueltig) return null;

        // Zeitpunkt der letzten Anmeldung aktualisieren.
        await anfrageDb
          .update(userTable)
          .set({ lastLoginAt: new Date() })
          .where(eq(userTable.id, u.id))
          .catch(() => {});

        return {
          id: u.id,
          email: u.email,
          name: u.name,
          role: u.role,
          companyId: u.companyId,
          bereich,
        } as AuthUser & { bereich: DbBereich };
      },
    }),
  ],
});
