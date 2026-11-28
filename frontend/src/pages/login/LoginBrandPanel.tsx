export function LoginBrandPanel() {
  return (
    <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#0B0F19] p-8 text-white lg:col-span-7 select-none">
      <img
        src="/codenexus-oficial.jpg"
        alt=""
        aria-hidden="true"
        width={2048}
        height={2048}
        className="absolute inset-0 h-full w-full object-cover scale-110 opacity-20 blur-[2px]"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#0B0F19]/85 via-[#0F172A]/75 to-[#0B0F19]/95" />

      <div className="relative z-10 flex h-full flex-col justify-between">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-orange-500" />
          <span className="text-xs font-bold tracking-widest uppercase text-slate-300">CodeNexus Soft S.R.L.</span>
        </div>

        <div className="my-auto flex flex-col items-center text-center">
          <img
            src="/codenexus-oficial.jpg"
            alt="CodeNexus"
            width={240}
            height={240}
            className="h-56 w-56 rounded-2xl object-cover shadow-2xl ring-1 ring-white/15"
          />
          <h2 className="mt-5 text-2xl font-black tracking-tight text-white">SIGFAR</h2>
          <p className="mt-1 text-sm font-medium text-slate-300">Sistema Integrado de Gestión Farmacéutica</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-[11px] text-slate-400">
          <span className="font-semibold text-slate-300">FARMACORP S.A.</span>
          <div className="flex items-center gap-1.5">
            <span className="rounded bg-white/10 px-2 py-0.5 font-medium text-slate-300">AGEMED</span>
            <span className="rounded bg-white/10 px-2 py-0.5 font-medium text-slate-300">Ley 1008</span>
            <span className="rounded bg-white/10 px-2 py-0.5 font-medium text-slate-300">Ley 843</span>
          </div>
        </div>
      </div>
    </div>
  );
}
