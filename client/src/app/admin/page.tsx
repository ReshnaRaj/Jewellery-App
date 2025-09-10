"use client";
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';

export default function AdminPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [rates, setRates] = useState({ gold24k: '', gold22k: '', gold18k: '', platinum: '', silver: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const res = await api.get('/admin/dashboard');
      setStats(res.data);
      setLoading(false);
    };
    if (user?.role === 'admin') load();
  }, [user]);

  const submitRates = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/metal-rates', {
      gold24k: Number(rates.gold24k),
      gold22k: Number(rates.gold22k),
      gold18k: Number(rates.gold18k),
      platinum: Number(rates.platinum),
      silver: Number(rates.silver),
    });
    alert('Rates saved');
  };

  if (!user || user.role !== 'admin') return <p>Admin access required.</p>;
  if (loading) return <p>Loading...</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Admin</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded border p-4"><div className="text-sm text-gray-600">Users</div><div className="text-2xl font-semibold">{stats.stats.totalUsers}</div></div>
        <div className="rounded border p-4"><div className="text-sm text-gray-600">Products</div><div className="text-2xl font-semibold">{stats.stats.totalProducts}</div></div>
        <div className="rounded border p-4"><div className="text-sm text-gray-600">Orders</div><div className="text-2xl font-semibold">{stats.stats.totalOrders}</div></div>
        <div className="rounded border p-4"><div className="text-sm text-gray-600">Revenue</div><div className="text-2xl font-semibold">₹ {stats.stats.totalRevenue}</div></div>
      </div>

      <form onSubmit={submitRates} className="rounded border p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {Object.keys(rates).map((key) => (
          <div key={key} className="flex flex-col">
            <label className="text-sm mb-1">{key}</label>
            <input value={(rates as any)[key]} onChange={(e) => setRates({ ...rates, [key]: e.target.value })} className="rounded border px-3 py-2" required />
          </div>
        ))}
        <button className="sm:col-span-2 lg:col-span-5 rounded bg-black px-4 py-2 text-white">Save Rates</button>
      </form>
    </div>
  );
}


