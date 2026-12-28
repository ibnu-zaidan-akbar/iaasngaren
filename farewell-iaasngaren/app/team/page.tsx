import Link from "next/link";

export default function TeamPlaceholder() {
  return (
    <main className="grid min-h-dvh place-content-center gap-5 bg-[#f9e6ca] p-8 text-center">
      <h1 className="text-4xl italic">Team</h1>
      <p>Halaman ini sedang disiapkan.</p>
      <Link className="underline underline-offset-4" href="/">Kembali ke buku</Link>
    </main>
  );
}
