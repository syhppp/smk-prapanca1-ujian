import Link from "next/link";

export default function Nav({ title, nama, links }: { title: string; nama: string; links: { href: string; label: string }[] }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <span className="font-bold">{title}</span>
        <nav className="flex flex-wrap gap-3 text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="text-blue-700 hover:underline">{l.label}</Link>
          ))}
        </nav>
        <form action="/logout" method="post" className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-slate-600">{nama}</span>
          <button className="text-red-600 hover:underline">Keluar</button>
        </form>
      </div>
    </header>
  );
}
