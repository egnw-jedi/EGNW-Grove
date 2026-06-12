import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { canEditSection, requireSession } from "@/lib/session";
import {
  addResourceLink,
  createPost,
  deletePost,
  deleteResourceLink,
} from "./actions";

export default async function SectionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requireSession();
  const { slug } = await params;

  const section = await db.section.findUnique({
    where: { slug },
    include: {
      posts: {
        orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
        include: { author: true },
      },
      links: { orderBy: { createdAt: "desc" } },
      notionPages: { orderBy: { title: "asc" } },
    },
  });
  if (!section || section.archivedAt) notFound();

  const canEdit = await canEditSection(user.id, section.id);

  return (
    <div>
      <h1 className="text-2xl font-semibold">{section.name}</h1>
      {section.description && (
        <p className="mt-1 text-stone-500">{section.description}</p>
      )}

      <div className="mt-8 grid gap-10 md:grid-cols-[2fr_1fr]">
        <div>
          <h2 className="mb-3 text-lg font-semibold">Posts</h2>
          {canEdit && (
            <form
              action={createPost}
              className="mb-6 space-y-2 rounded-lg border border-stone-200 bg-white p-4"
            >
              <input type="hidden" name="sectionId" value={section.id} />
              <input
                name="title"
                required
                placeholder="Post title"
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              />
              <textarea
                name="body"
                required
                rows={4}
                placeholder="Write an announcement…"
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              />
              <button className="rounded bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600">
                Publish
              </button>
            </form>
          )}
          {section.posts.length === 0 ? (
            <p className="text-sm text-stone-500">No posts yet.</p>
          ) : (
            <ul className="space-y-4">
              {section.posts.map((p) => (
                <li
                  key={p.id}
                  className="rounded-lg border border-stone-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-medium">
                      {p.pinned && <span title="Pinned">📌 </span>}
                      {p.title}
                    </h3>
                    {canEdit && (
                      <form action={deletePost}>
                        <input type="hidden" name="id" value={p.id} />
                        <button className="text-xs text-stone-400 hover:text-red-600">
                          Delete
                        </button>
                      </form>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-stone-700">
                    {p.body}
                  </p>
                  <p className="mt-2 text-xs text-stone-400">
                    {p.author.name ?? p.author.email} ·{" "}
                    {p.publishedAt.toLocaleDateString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="space-y-8">
          <div>
            <h2 className="mb-3 text-lg font-semibold">Library</h2>
            {section.notionPages.length === 0 ? (
              <p className="text-sm text-stone-500">
                No Notion pages linked yet. (Notion embedding arrives in
                Phase 2.)
              </p>
            ) : (
              <ul className="space-y-2 text-sm">
                {section.notionPages.map((n) => (
                  <li
                    key={n.id}
                    className="rounded border border-stone-200 bg-white p-3"
                  >
                    {n.title}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h2 className="mb-3 text-lg font-semibold">Files & links</h2>
            {canEdit && (
              <form
                action={addResourceLink}
                className="mb-4 space-y-2 rounded-lg border border-stone-200 bg-white p-3"
              >
                <input type="hidden" name="sectionId" value={section.id} />
                <input
                  name="title"
                  required
                  placeholder="Title"
                  className="w-full rounded border border-stone-300 px-2 py-1.5 text-sm"
                />
                <input
                  name="url"
                  type="url"
                  required
                  placeholder="OneDrive / SharePoint link"
                  className="w-full rounded border border-stone-300 px-2 py-1.5 text-sm"
                />
                <input
                  name="description"
                  placeholder="Description (optional)"
                  className="w-full rounded border border-stone-300 px-2 py-1.5 text-sm"
                />
                <button className="rounded bg-emerald-700 px-3 py-1.5 text-sm text-white hover:bg-emerald-600">
                  Add link
                </button>
              </form>
            )}
            {section.links.length === 0 ? (
              <p className="text-sm text-stone-500">No links yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {section.links.map((l) => (
                  <li
                    key={l.id}
                    className="flex items-start justify-between gap-2 rounded border border-stone-200 bg-white p-3"
                  >
                    <div>
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-emerald-700 hover:underline"
                      >
                        {l.title}
                      </a>
                      {l.description && (
                        <p className="text-xs text-stone-500">
                          {l.description}
                        </p>
                      )}
                    </div>
                    {canEdit && (
                      <form action={deleteResourceLink}>
                        <input type="hidden" name="id" value={l.id} />
                        <button className="text-xs text-stone-400 hover:text-red-600">
                          Delete
                        </button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
