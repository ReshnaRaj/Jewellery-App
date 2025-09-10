"use client";
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const res = await api.get(`/products/${params.id}`);
      setProduct(res.data.product);
      setLoading(false);
    };
    if (params?.id) load();
  }, [params?.id]);

  const addToCart = async () => {
    if (!user) return alert('Please login to add to cart');
    await api.post('/cart/add', { productId: Number(params.id), quantity: 1 });
    alert('Added to cart');
  };

  if (loading) return <p>Loading...</p>;
  if (!product) return <p>Not found</p>;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {product.image_url && (
        <img src={product.image_url} alt={product.name} className="rounded-lg border w-full object-cover" />
      )}
      <div>
        <h1 className="text-2xl font-semibold">{product.name}</h1>
        <p className="text-gray-600 mt-2">{product.category} • {product.metal_type}</p>
        <p className="mt-4">Weight: {product.weight} g</p>
        <p className="mt-1">Making charges: ₹ {product.making_charges}</p>
        <p className="mt-4 text-xl font-bold">₹ {Math.round(product.currentPrice)}</p>
        <button onClick={addToCart} className="mt-6 rounded bg-black px-4 py-2 text-white">Add to Cart</button>
        <p className="mt-6 text-sm text-gray-700 leading-6">{product.description}</p>
      </div>
    </div>
  );
}


