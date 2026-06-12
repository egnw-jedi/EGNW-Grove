"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { canEditSection, requireSession } from "@/lib/session";

const postSchema = z.object({
  sectionId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(20000),
});

export async function createPost(formData: FormData) {
  const user = await requireSession();
  const data = postSchema.parse({
    sectionId: formData.get("sectionId"),
    title: formData.get("title"),
    body: formData.get("body"),
  });
  if (!(await canEditSection(user.id, data.sectionId))) {
    throw new Error("Not authorized to post in this section");
  }
  const section = await db.section.findUniqueOrThrow({
    where: { id: data.sectionId },
  });
  await db.post.create({ data: { ...data, authorId: user.id } });
  await logAudit(user.id, "post.create", section.slug, data.title);
  revalidatePath(`/d/${section.slug}`);
}

const linkSchema = z.object({
  sectionId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  url: z.string().trim().url().max(2000),
  description: z.string().trim().max(500).optional(),
});

export async function addResourceLink(formData: FormData) {
  const user = await requireSession();
  const data = linkSchema.parse({
    sectionId: formData.get("sectionId"),
    title: formData.get("title"),
    url: formData.get("url"),
    description: (formData.get("description") as string) || undefined,
  });
  if (!(await canEditSection(user.id, data.sectionId))) {
    throw new Error("Not authorized to add links in this section");
  }
  const section = await db.section.findUniqueOrThrow({
    where: { id: data.sectionId },
  });
  await db.resourceLink.create({ data: { ...data, addedById: user.id } });
  await logAudit(user.id, "link.create", section.slug, data.url);
  revalidatePath(`/d/${section.slug}`);
}

export async function deletePost(formData: FormData) {
  const user = await requireSession();
  const id = z.string().min(1).parse(formData.get("id"));
  const post = await db.post.findUniqueOrThrow({
    where: { id },
    include: { section: true },
  });
  if (!(await canEditSection(user.id, post.sectionId))) {
    throw new Error("Not authorized");
  }
  await db.post.delete({ where: { id } });
  await logAudit(user.id, "post.delete", post.section.slug, post.title);
  revalidatePath(`/d/${post.section.slug}`);
}

export async function deleteResourceLink(formData: FormData) {
  const user = await requireSession();
  const id = z.string().min(1).parse(formData.get("id"));
  const link = await db.resourceLink.findUniqueOrThrow({
    where: { id },
    include: { section: true },
  });
  if (!(await canEditSection(user.id, link.sectionId))) {
    throw new Error("Not authorized");
  }
  await db.resourceLink.delete({ where: { id } });
  await logAudit(user.id, "link.delete", link.section.slug, link.url);
  revalidatePath(`/d/${link.section.slug}`);
}
