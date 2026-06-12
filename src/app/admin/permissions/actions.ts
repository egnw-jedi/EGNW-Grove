"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { requireSiteAdmin } from "@/lib/session";

const grantSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(["SITE_ADMIN", "SECTION_OWNER", "SECTION_EDITOR"]),
  sectionId: z.string().optional(),
});

export async function createGrant(formData: FormData) {
  const admin = await requireSiteAdmin();
  const data = grantSchema.parse({
    email: formData.get("email"),
    role: formData.get("role"),
    sectionId: (formData.get("sectionId") as string) || undefined,
  });

  if (data.role !== "SITE_ADMIN" && !data.sectionId) {
    throw new Error("Section roles need a section");
  }

  const user = await db.user.findUnique({ where: { email: data.email } });
  if (!user) {
    // Users are created on first sign-in; Graph people-search comes later.
    throw new Error(
      `No user with email ${data.email} — they must sign in to Grove once first.`
    );
  }

  const sectionId = data.role === "SITE_ADMIN" ? null : data.sectionId!;
  const existing = await db.permissionGrant.findFirst({
    where: { userId: user.id, sectionId, role: data.role },
  });
  if (!existing) {
    await db.permissionGrant.create({
      data: {
        userId: user.id,
        sectionId,
        role: data.role,
        grantedBy: admin.id,
      },
    });
  }
  await logAudit(admin.id, "grant.create", data.email, data.role);
  revalidatePath("/admin/permissions");
}

export async function revokeGrant(formData: FormData) {
  const admin = await requireSiteAdmin();
  const id = z.string().min(1).parse(formData.get("id"));
  const grant = await db.permissionGrant.findUniqueOrThrow({
    where: { id },
    include: { user: true },
  });
  await db.permissionGrant.delete({ where: { id } });
  await logAudit(admin.id, "grant.revoke", grant.user.email, grant.role);
  revalidatePath("/admin/permissions");
}
