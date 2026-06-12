import { db } from "@/lib/db";
import { createGrant, revokeGrant } from "./actions";

const ROLE_LABELS: Record<string, string> = {
  SITE_ADMIN: "Site Admin",
  SECTION_OWNER: "Section Owner",
  SECTION_EDITOR: "Section Editor",
};

export default async function PermissionsPage() {
  const [grants, sections] = await Promise.all([
    db.permissionGrant.findMany({
      include: { user: true, section: true },
      orderBy: { grantedAt: "desc" },
    }),
    db.section.findMany({
      where: { archivedAt: null },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_320px]">
      <div>
        <h2 className="mb-3 text-lg font-semibold">Current grants</h2>
        {grants.length === 0 ? (
          <p className="text-sm text-stone-500">No grants yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-left text-xs uppercase text-stone-400">
                <th className="py-2">User</th>
                <th>Role</th>
                <th>Section</th>
                <th>Granted</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {grants.map((g) => (
                <tr key={g.id} className="border-b border-stone-100">
                  <td className="py-2">
                    <span className="font-medium">
                      {g.user.name ?? g.user.email}
                    </span>
                    <span className="block text-xs text-stone-400">
                      {g.user.email}
                    </span>
                  </td>
                  <td>{ROLE_LABELS[g.role]}</td>
                  <td className="text-stone-500">
                    {g.section?.name ?? "All sections"}
                  </td>
                  <td className="text-xs text-stone-400">
                    {g.grantedAt.toLocaleDateString()}
                  </td>
                  <td className="text-right">
                    <form action={revokeGrant}>
                      <input type="hidden" name="id" value={g.id} />
                      <button className="text-xs text-stone-400 hover:text-red-600">
                        Revoke
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <aside>
        <h2 className="mb-3 text-lg font-semibold">Grant a role</h2>
        <form
          action={createGrant}
          className="space-y-2 rounded-lg border border-stone-200 bg-white p-4"
        >
          <input
            name="email"
            type="email"
            required
            placeholder="user@evergreengoodwill.org"
            className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
          />
          <select
            name="role"
            required
            className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
            defaultValue="SECTION_EDITOR"
          >
            <option value="SECTION_EDITOR">Section Editor</option>
            <option value="SECTION_OWNER">Section Owner</option>
            <option value="SITE_ADMIN">Site Admin (all sections)</option>
          </select>
          <select
            name="sectionId"
            className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
            defaultValue=""
          >
            <option value="">— Section (not needed for Site Admin) —</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button className="rounded bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600">
            Grant
          </button>
          <p className="text-xs text-stone-400">
            The person must have signed in to Grove at least once.
          </p>
        </form>
      </aside>
    </div>
  );
}
