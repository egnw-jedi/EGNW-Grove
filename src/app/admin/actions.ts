"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { requireSiteAdmin } from "@/lib/session";

const sectionSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers, dashes"),
  description: z.string().trim().max(500).optional(),
  sortOrder: z.coerce.number().int().default(0),
});

export async function createSection(formData: FormData) {
  const admin = await requireSiteAdmin();
  const data = sectionSchema.parse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: (formData.get("description") as string) || undefined,
    sortOrder: formData.get("sortOrder") || 0,
  });
  await db.section.create({ data });
  await logAudit(admin.id, "section.create", data.slug, data.name);
  revalidatePath("/admin");
  revalidatePath("/");
}

export async function updateSection(formData: FormData) {
  const admin = await requireSiteAdmin();
  const id = z.string().min(1).parse(formData.get("id"));
  const data = sectionSchema.parse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: (formData.get("description") as string) || undefined,
    sortOrder: formData.get("sortOrder") || 0,
  });
  await db.section.update({ where: { id }, data });
  await logAudit(admin.id, "section.update", data.slug, data.name);
  revalidatePath("/admin");
  revalidatePath("/");
}

export async function setSectionArchived(formData: FormData) {
  const admin = await requireSiteAdmin();
  const id = z.string().min(1).parse(formData.get("id"));
  const archive = formData.get("archive") === "true";
  const section = await db.section.update({
    where: { id },
    data: { archivedAt: archive ? new Date() : null },
  });
  await logAudit(
    admin.id,
    archive ? "section.archive" : "section.restore",
    section.slug
  );
  revalidatePath("/admin");
  revalidatePath("/");
}
