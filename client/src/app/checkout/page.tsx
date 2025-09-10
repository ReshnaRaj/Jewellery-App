"use client";
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { api } from '@/lib/api';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

const schema = z.object({
  shippingAddress: z.string().min(10),
});

type FormData = z.infer<typeof schema>;

export default function CheckoutPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    const res = await api.post('/orders/checkout', data);
    router.push(`/orders/${res.data.order.id}`);
  };

  if (!user) return <p>Please login to checkout.</p>;

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-2xl font-semibold mb-6">Checkout</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-sm mb-1">Shipping Address</label>
          <textarea className="w-full rounded border px-3 py-2" rows={5} {...register('shippingAddress')}></textarea>
          {errors.shippingAddress && <p className="text-sm text-red-600 mt-1">{errors.shippingAddress.message}</p>}
        </div>
        <button disabled={isSubmitting} className="rounded bg-black px-4 py-2 text-white">Place Order</button>
      </form>
    </div>
  );
}


