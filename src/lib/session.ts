import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";

export type SessionUser = { id: string; email: string; name?: string | null };

export async function requireSession(): Promise<SessionUser> {
  const session = await auth();
  if (!session?.user?.id || !session.user.email) {
    redirect("/api/auth/signin");
  }
  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  };
}

export async function isSiteAdmin(userId: string): Promise<boolean> {
  const grant = await db.permissionGrant.findFirst({
    where: { userId, role: "SITE_ADMIN", sectionId: null },
  });
  return !!grant;
}

export async function requireSiteAdmin(): Promise<SessionUser> {
  const user = await requireSession();
  if (!(await isSiteAdmin(user.id))) redirect("/");
  return user;
}

/** Site admins, section owners, and section editors can edit a section. */
export async function canEditSection(
  userId: string,
  sectionId: string
): Promise<boolean> {
  const grant = await db.permissionGrant.findFirst({
    where: {
      userId,
      OR: [
        { role: "SITE_ADMIN", sectionId: null },
        { sectionId, role: { in: ["SECTION_OWNER", "SECTION_EDITOR"] } },
      ],
    },
  });
  return !!grant;
}

/** Section owners can manage editor grants for their section. */
export async function canManageSection(
  userId: string,
  sectionId: string
): Promise<boolean> {
  const grant = await db.permissionGrant.findFirst({
    where: {
      userId,
      OR: [
        { role: "SITE_ADMIN", sectionId: null },
        { sectionId, role: "SECTION_OWNER" },
      ],
    },
  });
  return !!grant;
}
