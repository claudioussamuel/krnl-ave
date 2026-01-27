"use client";
import dynamic from "next/dynamic";

const RaffleDashboard = dynamic(() => import("@/components/RaffleDashboard"), {
  ssr: false,
  loading: () => <div className="flex items-center justify-center min-h-screen">
    <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
  </div>
});

export default function Home() {
  return (
    <div className="relative min-h-screen bg-[#050505] text-white selection:bg-indigo-500/30">
      {/* Dynamic Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/20 rounded-full blur-[120px] animate-pulse-slow" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/20 rounded-full blur-[120px] animate-pulse-slow" style={{ animationDelay: '2s' }} />
        <div className="absolute top-[30%] left-[40%] w-[20%] h-[20%] bg-rose-600/10 rounded-full blur-[80px]" />
      </div>

      <main className="relative z-10 pt-12 pb-24">
        <RaffleDashboard />
      </main>

      {/* Decorative Lines */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.03]"
        style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '50px 50px' }}
      />
    </div>
  );
}

