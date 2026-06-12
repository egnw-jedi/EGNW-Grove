import { db } from "@/lib/db";

export default async function AuditPage() {
  const entries = await db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const actors = await db.user.findMany({
    where: { id: { in: [...new Set(entries.map((e) => e.actorId))] } },
  });
  const actorById = new Map(actors.map((a) => [a.id, a]));

  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">Audit log</h2>
      {entries.length === 0 ? (
        <p className="text-sm text-stone-500">Nothing logged yet.</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-stone-200 text-left text-xs uppercase text-stone-400">
              <th className="py-2">When</th>
              <th>Who</th>
              <th>Action</th>
              <th>Target</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-b border-stone-100">
                <td className="py-2 text-xs text-stone-400">
                  {e.createdAt.toLocaleString()}
                </td>
                <td>
                  {actorById.get(e.actorId)?.email ?? e.actorId}
                </td>
                <td className="font-mono text-xs">{e.action}</td>
                <td>{e.target}</td>
                <td className="text-stone-500">{e.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
