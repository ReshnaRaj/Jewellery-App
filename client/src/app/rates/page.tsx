"use client";
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

type Rates = {
  gold24k: number;
  gold22k: number;
  gold18k: number;
  platinum: number;
  silver: number;
  date: string;
  lastUpdated: string;
};

export default function RatesPage() {
  const [rates, setRates] = useState<Rates | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const res = await api.get('/metal-rates/latest');
      setRates(res.data.rates);
      setLoading(false);
    };
    load();
  }, []);

  if (loading) return <p>Loading...</p>;
  if (!rates) return <p>No rates available</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Today's Metal Rates</h1>
      <p className="text-gray-600">Date: {new Date(rates.date).toLocaleDateString()}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded border p-4"><h3 className="font-medium">Gold 24K</h3><p className="text-xl mt-2">₹ {rates.gold24k}</p></div>
        <div className="rounded border p-4"><h3 className="font-medium">Gold 22K</h3><p className="text-xl mt-2">₹ {rates.gold22k}</p></div>
        <div className="rounded border p-4"><h3 className="font-medium">Gold 18K</h3><p className="text-xl mt-2">₹ {rates.gold18k}</p></div>
        <div className="rounded border p-4"><h3 className="font-medium">Platinum</h3><p className="text-xl mt-2">₹ {rates.platinum}</p></div>
        <div className="rounded border p-4"><h3 className="font-medium">Silver</h3><p className="text-xl mt-2">₹ {rates.silver}</p></div>
      </div>
    </div>
  );
}


