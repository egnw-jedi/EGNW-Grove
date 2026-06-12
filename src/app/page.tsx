import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";

export default async function HomePage() {
  await requireSession();

  const [sections, recentPosts] = await Promise.all([
    db.section.findMany({
      where: { archivedAt: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    db.post.findMany({
      orderBy: { publishedAt: "desc" },
      take: 8,
      include: { section: true, author: true },
    }),
  ]);

  return (
    <div className="grid gap-10 md:grid-cols-[2fr_1fr]">
      <div>
        <h1 className="mb-4 text-2xl font-semibold">Departments</h1>
        {sections.length === 0 ? (
          <p className="text-stone-500">
            No departments yet. A site admin can create them in the Admin
            panel.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {sections.map((s) => (
              <Link
                key={s.id}
                href={`/d/${s.slug}`}
                className="rounded-lg border border-stone-200 bg-white p-4 shadow-sm hover:border-emerald-600"
              >
                <h2 className="font-medium">{s.name}</h2>
                {s.description && (
                  <p className="mt-1 text-sm text-stone-500">
                    {s.description}
                  </p>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
      <aside>
        <h2 className="mb-4 text-lg font-semibold">Recent posts</h2>
        {recentPosts.length === 0 ? (
          <p className="text-sm text-stone-500">Nothing posted yet.</p>
        ) : (
          <ul className="space-y-3">
            {recentPosts.map((p) => (
              <li
                key={p.id}
                className="rounded border border-stone-200 bg-white p-3"
              >
                <Link
                  href={`/d/${p.section.slug}`}
                  className="text-xs font-medium uppercase tracking-wide text-emerald-700"
                >
                  {p.section.name}
                </Link>
                <p className="text-sm font-medium">{p.title}</p>
                <p className="text-xs text-stone-400">
                  {p.author.name ?? p.author.email} ·{" "}
                  {p.publishedAt.toLocaleDateString()}
                </p>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
