import { useState } from 'react';

function IconoFallbackSvg() {
  return (
    <svg className="h-9 w-9 shrink-0 drop-shadow-xs" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M20 4L7 11.5V28.5L20 36L21 34.2V29.5L12 24.3V15.7L20 11.1L21 9.3L20 4Z" fill="#1E293B" />
      <path d="M7 11.5L20 4L21 9.3L12 14.5L7 11.5Z" fill="#475569" />
      <path d="M14.5 18.5L12.5 20L14.5 21.5M19 18.5L21 20L19 21.5M17.5 17L16 23" stroke="#FFA048" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 4L33 11.5V28.5L24 33.7V25.2L28 22.9V17.1L20 12.5V4Z" fill="#D9480F" />
      <path d="M20 4L33 11.5L28 14.4L20 9.8V4Z" fill="#FFA048" />
      <path d="M20 12.5L28 17.1V22.9L20 27.5V36L33 28.5V20.5L24 25.7V33.7L20 36V12.5Z" fill="#FF5500" />
      <path d="M20 27.5L24 25.2V29.8L20 32V27.5Z" fill="#1E293B" />
    </svg>
  );
}

export function LogoCodeNexus() {
  const [error, setError] = useState(false);

  return (
    <div className="flex h-9 items-center gap-2.5 select-none" aria-label="CodeNexus Soft S.R.L.">
      {error ? (
        <IconoFallbackSvg />
      ) : (
        <img
          src="/codenexus-oficial.jpg"
          alt="CodeNexus"
          width={36}
          height={36}
          className="h-9 w-9 rounded-lg object-cover shrink-0 ring-1 ring-slate-900/15"
          onError={() => setError(true)}
        />
      )}
      <div className="flex flex-col justify-center">
        <span className="font-extrabold text-sm tracking-tight text-slate-900 leading-none">
          Code<span className="text-[#FF6A00]">Nexus</span>
        </span>
        <span className="text-[8px] font-bold tracking-wider text-slate-500 uppercase leading-none mt-1">
          Soluciones Inteligentes
        </span>
      </div>
    </div>
  );
}
