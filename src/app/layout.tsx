import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { auth, signIn, signOut } from "@/auth";
import { isSiteAdmin } from "@/lib/session";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "EGNW Grove",
  description: "Evergreen Goodwill intranet",
};

// Authenticated intranet: every page is rendered per-request.
export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  const user = session?.user;
  const admin = user?.id ? await isSiteAdmin(user.id) : false;

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-stone-50 text-stone-900">
        <header className="bg-emerald-900 text-white">
          <div className="mx-auto max-w-5xl px-4 py-3 flex items-center gap-6">
            <Link href="/" className="text-lg font-semibold tracking-tight">
              EGNW Grove
            </Link>
            <nav className="flex items-center gap-4 text-sm text-emerald-100">
              <Link href="/" className="hover:text-white">
                Departments
              </Link>
              {admin && (
                <Link href="/admin" className="hover:text-white">
                  Admin
                </Link>
              )}
            </nav>
            <div className="ml-auto flex items-center gap-3 text-sm">
              {user ? (
                <>
                  <span className="text-emerald-100">
                    {user.name ?? user.email}
                  </span>
                  <form
                    action={async () => {
                      "use server";
                      await signOut({ redirectTo: "/" });
                    }}
                  >
                    <button className="rounded bg-emerald-800 px-3 py-1 hover:bg-emerald-700">
                      Sign out
                    </button>
                  </form>
                </>
              ) : (
                <form
                  action={async () => {
                    "use server";
                    await signIn("microsoft-entra-id");
                  }}
                >
                  <button className="rounded bg-emerald-800 px-3 py-1 hover:bg-emerald-700">
                    Sign in
                  </button>
                </form>
              )}
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
          {children}
        </main>
        <footer className="border-t border-stone-200 py-4 text-center text-xs text-stone-400">
          Evergreen Goodwill · internal use only
        </footer>
      </body>
    </html>
  );
}
