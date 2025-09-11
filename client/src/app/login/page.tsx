// "use client";
// import { useForm } from 'react-hook-form';
// import { z } from 'zod';
// import { zodResolver } from '@hookform/resolvers/zod';
// import { useAuth } from '@/context/AuthContext';
// import { useRouter } from 'next/navigation';

// const schema = z.object({
//   email: z.string().email(),
//   password: z.string().min(6),
// });

// type FormData = z.infer<typeof schema>;

// export default function LoginPage() {
//   const { login } = useAuth();
//   const router = useRouter();
//   const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({ resolver: zodResolver(schema) });

//   const onSubmit = async (data: FormData) => {
//     await login(data.email, data.password);
//     router.push('/');
//   };

//   return (
//     <div className="max-w-md mx-auto">
//       <h1 className="text-2xl font-semibold mb-6">Login</h1>
//       <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
//         <div>
//           <label className="block text-sm mb-1">Email</label>
//           <input type="email" className="w-full rounded border px-3 py-2" {...register('email')} />
//           {errors.email && <p className="text-sm text-red-600 mt-1">{errors.email.message}</p>}
//         </div>
//         <div>
//           <label className="block text-sm mb-1">Password</label>
//           <input type="password" className="w-full rounded border px-3 py-2" {...register('password')} />
//           {errors.password && <p className="text-sm text-red-600 mt-1">{errors.password.message}</p>}
//         </div>
//         <button disabled={isSubmitting} className="rounded bg-black px-4 py-2 text-white">Login</button>
//       </form>
//     </div>
//   );
// }


