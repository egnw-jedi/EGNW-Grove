import { db } from "@/lib/db";

export async function logAudit(
  actorId: string,
  action: string,
  target: string,
  detail?: string
) {
  await db.auditLog.create({ data: { actorId, action, target, detail } });
}
