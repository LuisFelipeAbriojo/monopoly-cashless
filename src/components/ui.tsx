import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

const variants: Record<Variant, string> = {
  primary: 'bg-emerald-600 text-white active:bg-emerald-700 disabled:bg-emerald-300',
  secondary: 'bg-white text-stone-800 ring-1 ring-stone-200 active:bg-stone-100 disabled:text-stone-400',
  danger: 'bg-red-600 text-white active:bg-red-700 disabled:bg-red-300',
  ghost: 'bg-transparent text-stone-600 active:bg-stone-200',
};

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`flex min-h-14 items-center justify-center gap-2 rounded-2xl px-5 text-lg font-bold transition-colors select-none ${variants[variant]} ${className}`}
    />
  );
}

export function Token({ token, color, size = 'md' }: { token: string; color: string; size?: 'sm' | 'md' | 'lg' }) {
  const s = { sm: 'size-8 text-base', md: 'size-11 text-xl', lg: 'size-16 text-3xl' }[size];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${s}`}
      style={{ backgroundColor: color + '33', boxShadow: `inset 0 0 0 3px ${color}` }}
    >
      {token}
    </span>
  );
}

/** Hoja modal que sube desde abajo (cómoda con una mano). */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 animate-fade" onClick={onClose}>
      <div
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-stone-50 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl animate-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-stone-300" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-stone-900">{title}</h2>
          <button onClick={onClose} className="rounded-full p-2 text-2xl leading-none text-stone-400 active:bg-stone-200" aria-label="Cerrar">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <p className="mb-2 text-sm font-semibold tracking-wide text-stone-500 uppercase">{children}</p>;
}
