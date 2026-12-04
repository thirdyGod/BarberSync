import type { ReactNode } from 'react';
import { Check, CircleAlert, Clock3, MapPin, Scissors, Star } from 'lucide-react';

export function Wordmark({ compact = false, dark = false }: { compact?: boolean; dark?: boolean }): JSX.Element {
  return <span className={`inline-flex items-center font-black tracking-tight ${dark ? 'text-white' : 'text-ink'}`}><span className={compact ? 'text-base' : 'text-lg'}>Barber<span className="text-accent">Sync</span></span></span>;
}

export function Stars({ rating, size = 15 }: { rating: number; size?: number }): JSX.Element {
  return <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>{[1, 2, 3, 4, 5].map((value) => <Star key={value} size={size} fill={value <= Math.round(rating) ? '#c75b3d' : 'transparent'} color={value <= Math.round(rating) ? '#c75b3d' : '#b3bdb8'} />)}</span>;
}

export function StatusPill({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'success' | 'accent' | 'danger' | 'neutral' | 'muted' }): JSX.Element {
  const classes = { success: 'bg-mint text-mint-ink', accent: 'bg-accent-soft text-accent', danger: 'bg-[#fff0ee] text-[#a33b32]', neutral: 'bg-[#eef2ef] text-muted', muted: 'bg-canvas text-muted' };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${classes[tone]}`}>{tone === 'success' ? <Check size={12} /> : tone === 'accent' ? <Clock3 size={12} /> : null}{children}</span>;
}

export function ShopVisual({ name, photoUrl, tall = false }: { name: string; photoUrl?: string; tall?: boolean }): JSX.Element {
  return <div className={`relative overflow-hidden rounded-2xl bg-[#e7eee8] ${tall ? 'h-72' : 'h-40'}`}>
    {photoUrl ? <img src={photoUrl} alt={`${name} shop interior`} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center bg-[radial-gradient(circle_at_25%_25%,#f6d0bd,transparent_38%),linear-gradient(135deg,#dbece2,#f6f1e8)]"><Scissors size={34} className="text-accent/70" /></div>}
    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/50 to-transparent p-3 pt-10 text-xs font-semibold text-white">{name}</div>
  </div>;
}

export function PageTitle({ eyebrow, title, description, action }: { eyebrow: string; title: string; description?: string; action?: ReactNode }): JSX.Element {
  return <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><div className="eyebrow">{eyebrow}</div><h1 className="mt-2 text-3xl font-black tracking-[-0.04em] text-ink sm:text-4xl">{title}</h1>{description ? <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{description}</p> : null}</div>{action ? <div className="shrink-0">{action}</div> : null}</div>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }): JSX.Element {
  return <div className="surface grid min-h-48 place-items-center p-8 text-center"><div><div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-canvas text-muted"><CircleAlert size={20} /></div><h3 className="mt-3 font-bold text-ink">{title}</h3><p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted">{description}</p>{action ? <div className="mt-4">{action}</div> : null}</div></div>;
}

export function LoadingState({ label = 'Loading BarberSync data…' }: { label?: string }): JSX.Element {
  return <div className="surface flex min-h-40 items-center justify-center gap-3 p-8 text-sm font-semibold text-muted"><span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" />{label}</div>;
}

export function ErrorState({ title = 'Something needs attention', description = 'BarberSync needs an internet connection to load this view.' }: { title?: string; description?: string }): JSX.Element {
  return <div className="rounded-2xl border border-[#f1c8bf] bg-[#fff7f4] p-4 text-sm text-[#8e4437]"><div className="font-bold">{title}</div><div className="mt-1 leading-6">{description}</div></div>;
}

export function LocationLine({ barangay, address }: { barangay: string; address: string }): JSX.Element {
  return <div className="flex items-start gap-2 text-xs text-muted"><MapPin size={14} className="mt-0.5 shrink-0 text-accent" /><span>{barangay} · {address}</span></div>;
}
