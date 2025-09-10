"use client";
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';

export default function CartPage() {
  const { user } = useAuth();
  const [data, setData] = useState<any>({ items: [], summary: { totalAmount: 0, totalItems: 0 } });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const res = await api.get('/cart');
    setData(res.data);
    setLoading(false);
  };

  useEffect(() => {
    if (user) load();
  }, [user]);

  const updateQty = async (cartId: number, quantity: number) => {
    await api.put(`/cart/${cartId}`, { quantity });
    load();
  };

  const removeItem = async (cartId: number) => {
    await api.delete(`/cart/${cartId}`);
    load();
  };

  if (!user) return <p>Please <Link href="/login" className="underline">login</Link> to view cart.</p>;
  if (loading) return <p>Loading...</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Your Cart</h1>
      {data.items.length === 0 ? (
        <p>Your cart is empty.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {data.items.map((item: any) => (
              <div key={item.cartId} className="flex gap-4 border rounded p-4 items-center">
                {item.product.imageUrl && <img src={item.product.imageUrl} alt="" className="w-24 h-24 object-cover rounded" />}
                <div className="flex-1">
                  <p className="font-medium">{item.product.name}</p>
                  <p className="text-sm text-gray-600">₹ {Math.round(item.unitPrice)} x {item.quantity}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <button className="rounded border px-2 py-1" onClick={() => updateQty(item.cartId, Math.max(1, item.quantity - 1))}>-</button>
                    <span>{item.quantity}</span>
                    <button className="rounded border px-2 py-1" onClick={() => updateQty(item.cartId, item.quantity + 1)}>+</button>
                    <button className="ml-4 text-sm text-red-600" onClick={() => removeItem(item.cartId)}>Remove</button>
                  </div>
                </div>
                <div className="font-semibold">₹ {Math.round(item.totalPrice)}</div>
              </div>
            ))}
          </div>
          <div className="border rounded p-4 h-fit">
            <h2 className="font-medium">Summary</h2>
            <div className="mt-2 flex justify-between"><span>Items</span><span>{data.summary.totalItems}</span></div>
            <div className="mt-2 flex justify-between"><span>Total</span><span className="font-semibold">₹ {Math.round(data.summary.totalAmount)}</span></div>
            <Link href="/checkout" className="mt-4 block text-center rounded bg-black px-4 py-2 text-white">Checkout</Link>
          </div>
        </div>
      )}
    </div>
  );
}


