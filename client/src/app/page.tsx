import Link from "next/link";

export default function Home() {
  return (
    <div className="space-y-8">
      <section className="rounded-lg border p-6">
        <h1 className="text-2xl font-semibold">Welcome to the Jewellery Store</h1>
        <p className="text-gray-600 mt-2">Browse today’s metal rates and our curated catalog.</p>
        <div className="mt-4 flex gap-3">
          <Link href="/catalog" className="rounded bg-black px-4 py-2 text-white">View Catalog</Link>
          <Link href="/rates" className="rounded border px-4 py-2">View Rates</Link>
        </div>
      </section>
    </div>
  );
}
