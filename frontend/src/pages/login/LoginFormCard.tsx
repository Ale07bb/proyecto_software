import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  error: string | null;
}

export function LoginFormCard({ children, error }: Props) {
  return (
    <div className="w-full max-w-md rounded-2xl border border-border-clean bg-surface p-7 shadow-sm sm:p-8">
      {children}
      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-[#BA1A1A]"
        >
          {error}
        </div>
      )}
    </div>
  );
}
