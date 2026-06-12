import Link from "next/link";
import { db } from "@/lib/db";
import { createSection, setSectionArchived } from "./actions";

export default async function AdminSectionsPage() {
  const sections = await db.section.findMany({
    orderBy: [{ archivedAt: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { posts: true, links: true, notionPages: true } } },
  });

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_320px]">
      <div>
        <h2 className="mb-3 text-lg font-semibold">Sections</h2>
        {sections.length === 0 ? (
          <p className="text-sm text-stone-500">
            No sections yet — create the first department on the right.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-left text-xs uppercase text-stone-400">
                <th className="py-2">Name</th>
                <th>Slug</th>
                <th>Content</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sections.map((s) => (
                <tr key={s.id} className="border-b border-stone-100">
                  <td className="py-2 font-medium">
                    <Link
                      href={`/d/${s.slug}`}
                      className="hover:text-emerald-700"
                    >
                      {s.name}
                    </Link>
                  </td>
                  <td className="text-stone-500">/d/{s.slug}</td>
                  <td className="text-stone-500">
                    {s._count.posts} posts · {s._count.links} links ·{" "}
                    {s._count.notionPages} pages
                  </td>
                  <td>
                    {s.archivedAt ? (
                      <span className="text-stone-400">Archived</span>
                    ) : (
                      <span className="text-emerald-700">Active</span>
                    )}
                  </td>
                  <td className="text-right">
                    <form action={setSectionArchived}>
                      <input type="hidden" name="id" value={s.id} />
                      <input
                        type="hidden"
                        name="archive"
                        value={s.archivedAt ? "false" : "true"}
                      />
                      <button className="text-xs text-stone-400 hover:text-red-600">
                        {s.archivedAt ? "Restore" : "Archive"}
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
        <h2 className="mb-3 text-lg font-semibold">New section</h2>
        <form
          action={createSection}
          className="space-y-2 rounded-lg border border-stone-200 bg-white p-4"
        >
          <input
            name="name"
            required
            placeholder="Department name"
            className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            name="slug"
            required
            placeholder="slug (e.g. human-resources)"
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
          />
          <textarea
            name="description"
            rows={2}
            placeholder="Short description (optional)"
            className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            name="sortOrder"
            type="number"
            defaultValue={0}
            className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
            title="Sort order (lower shows first)"
          />
          <button className="rounded bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600">
            Create section
          </button>
        </form>
      </aside>
    </div>
  );
}
