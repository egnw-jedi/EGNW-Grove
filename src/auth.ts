import NextAuth from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { db } from "@/lib/db";

const TENANT_ID = process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID;
const ALLOWED_DOMAIN = process.env.ALLOWED_EMAIL_DOMAIN; // e.g. evergreengoodwill.org
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

type EntraProfile = {
  oid?: string;
  sub: string;
  tid?: string;
  email?: string;
  preferred_username?: string;
  name?: string;
};

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  providers: [
    MicrosoftEntraID({
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID!,
      clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET!,
      issuer: `https://login.microsoftonline.com/${TENANT_ID}/v2.0`,
    }),
  ],
  callbacks: {
    async signIn({ profile }) {
      const p = profile as EntraProfile | null;
      if (!p) return false;

      // Tenant lock: only tokens issued by the EGNW tenant are accepted.
      if (TENANT_ID && p.tid !== TENANT_ID) return false;

      const email = (p.email ?? p.preferred_username ?? "").toLowerCase();
      if (!email) return false;
      if (ALLOWED_DOMAIN && !email.endsWith(`@${ALLOWED_DOMAIN}`)) return false;

      const userId = p.oid ?? p.sub;
      await db.user.upsert({
        where: { id: userId },
        update: { email, name: p.name ?? null, lastLogin: new Date() },
        create: { id: userId, email, name: p.name ?? null },
      });

      // Bootstrap: emails listed in ADMIN_EMAILS become Site Admins on sign-in.
      if (ADMIN_EMAILS.includes(email)) {
        const existing = await db.permissionGrant.findFirst({
          where: { userId, role: "SITE_ADMIN", sectionId: null },
        });
        if (!existing) {
          await db.permissionGrant.create({
            data: { userId, role: "SITE_ADMIN", grantedBy: "bootstrap" },
          });
        }
      }
      return true;
    },
    async jwt({ token, profile }) {
      if (profile) {
        const p = profile as EntraProfile;
        token.uid = p.oid ?? p.sub;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.uid) {
        session.user.id = token.uid as string;
      }
      return session;
    },
  },
});
