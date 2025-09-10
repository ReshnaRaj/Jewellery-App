"use client";
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import Link from 'next/link';

type Product = {
  id: number;
  name: string;
  description: string;
  category: string;
  metal_type: string;
  weight: number;
  making_charges: number;
  image_url: string;
  current_price: number;
};

export default function CatalogPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<{ categories: string[]; metalTypes: string[] }>({ categories: [], metalTypes: [] });
  const [query, setQuery] = useState({ search: '', category: '', metalType: '' });

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const res = await api.get('/products', { params: query });
      setProducts(res.data.products);
      setFilters(res.data.filters);
      setLoading(false);
    };
    load();
  }, [query]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Catalog</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <input
          placeholder="Search products"
          value={query.search}
          onChange={(e) => setQuery({ ...query, search: e.target.value })}
          className="border rounded px-3 py-2 col-span-2"
        />
        <select
          value={query.category}
          onChange={(e) => setQuery({ ...query, category: e.target.value })}
          className="border rounded px-3 py-2"
        >
          <option value="">All Categories</option>
          {filters.categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={query.metalType}
          onChange={(e) => setQuery({ ...query, metalType: e.target.value })}
          className="border rounded px-3 py-2"
        >
          <option value="">All Metals</option>
          {filters.metalTypes.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>
      {loading ? (
        <p>Loading...</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => (
            <Link key={p.id} href={`/product/${p.id}`} className="border rounded-lg overflow-hidden hover:shadow focus:outline-none focus:ring">
              {p.image_url && (
                <img src={p.image_url} alt={p.name} className="aspect-square object-cover w-full" />
              )}
              <div className="p-4">
                <h3 className="font-medium truncate" title={p.name}>{p.name}</h3>
                <p className="text-sm text-gray-600">{p.metal_type} • {p.category}</p>
                <p className="mt-2 font-semibold">₹ {Math.round(p.current_price)}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}


