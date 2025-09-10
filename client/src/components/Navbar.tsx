"use client";
import Link from 'next/link';
import { useState } from 'react';
import { ShoppingCart, LogIn, LogOut, User2, Gauge } from 'lucide-react';

export default function Navbar() {
   const [user, setUser] = useState<{ firstName: string; role: string } | null>({
    firstName: "Reshna",
    role: "admin", // try "user" or null for testing
  });
  const logout=()=>{
    setUser(null)
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60">
      <div className="container mx-auto flex h-14 items-center justify-between px-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-semibold">Jewellery</Link>
          <nav className="hidden md:flex items-center gap-4 text-sm text-gray-600">
            <Link href="/catalog" className="hover:text-black">Catalog</Link>
            <Link href="/rates" className="hover:text-black">Rates</Link>
            {user?.role === 'admin' && (
              <Link href="/admin" className="flex items-center gap-1 hover:text-black"><Gauge size={16}/> Admin</Link>
            )}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/cart" aria-label="Cart" className="p-2 rounded hover:bg-gray-100">
            <ShoppingCart size={20} />
          </Link>
          {user ? (
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-sm text-gray-600 flex items-center gap-1"><User2 size={16}/> {user.firstName}</span>
              <button onClick={logout} className="inline-flex items-center gap-1 rounded border px-3 py-1.5 text-sm hover:bg-gray-50" aria-label="Logout">
                <LogOut size={16}/> Logout
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login" className="inline-flex items-center gap-1 rounded border px-3 py-1.5 text-sm hover:bg-gray-50" aria-label="Login">
                <LogIn size={16}/> Login
              </Link>
              <Link href="/register" className="inline-flex items-center gap-1 rounded border px-3 py-1.5 text-sm hover:bg-gray-50" aria-label="Register">
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}


