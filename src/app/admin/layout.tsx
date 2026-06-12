import Link from "next/link";
import { requireSiteAdmin } from "@/lib/session";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireSiteAdmin();

  return (
    <div>
      <div className="mb-6 flex items-center gap-4 border-b border-stone-200 pb-3">
        <h1 className="text-xl font-semibold">Admin</h1>
        <nav className="flex gap-4 text-sm">
          <Link href="/admin" className="text-emerald-700 hover:underline">
            Sections
          </Link>
          <Link
            href="/admin/permissions"
            className="text-emerald-700 hover:underline"
          >
            Permissions
          </Link>
          <Link href="/admin/audit" className="text-emerald-700 hover:underline">
            Audit log
          </Link>
        </nav>
      </div>
      {children}
    </div>
  );
}
