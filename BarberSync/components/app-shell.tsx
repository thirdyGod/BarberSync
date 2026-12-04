'use client';

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Activity, ArrowRight, BarChart3, Bookmark, CalendarDays, Check, ChevronRight, Clock3, Crosshair, ExternalLink, Eye, EyeOff, FileText, Filter, Globe, Home, LayoutDashboard, LoaderCircle, LockKeyhole, LogIn, LogOut, MapPin, Menu, MessageSquareText, Minus, MoreHorizontal, Pencil, Plus, Search, Settings2, ShieldCheck, SlidersHorizontal, Store, Sun, Moon, Tag, UserRound, Users, X } from 'lucide-react';
import { accounts, barbers, customers, reviews, reservations, services, shops, shopHours, shopPhotos, shopTags, tags, TALISAY_BARANGAYS } from '@/data';
import { addReview, getShopReviews } from '@/services/process6_review';
import { getReport, type ReportPeriod } from '@/services/process3_report';
import { addShopBarber, addShopService, addShopTag, getOwnerShop, hydrateShopData, listPendingShops, removeShopBarber, removeShopService, setVerification, submitShopRegistration, updateShopHours, updateShopProfile, updateShopService } from '@/services/process2_shop';
import { getAvailableSlots, addWalkIn, completeReservation, flagNoShow, getCustomerBookings, getShopSchedule, requestCancellation, rescheduleReservation, resolveCancellation, createReservation } from '@/services/process4_reservation';
import { getShopCardData, recommendedShops, searchShops, TALISAY_CENTER, type Coordinates, type ShopCardData } from '@/services/process5_discovery';
import { hydrateAccountData, login, registerCustomer, registerOwner, updateCustomerProfile } from '@/services/process1_account';
import { EmptyState, ErrorState, LoadingState, LocationLine, PageTitle, ShopVisual, Stars, StatusPill, Wordmark } from '@/components/ui';
import type { AccountRole, Reservation } from '@/types/entities';

const ShopMap = dynamic(() => import('@/components/shop-map'), {
  ssr: false,
  loading: () => <div className="h-56 w-full animate-pulse rounded-2xl border border-line bg-canvas" />,
});

type Role = 'Guest' | AccountRole;

type ShellProps = { route: string; shopId?: string };

type NavItem = { href: string; label: string; icon: typeof Home };

const roleCopy: Record<Role, string> = { Guest: 'Browsing as guest', Customer: 'Customer workspace', Owner: 'Owner workspace', Admin: 'Platform admin' };
const barangays = ['All barangays', ...TALISAY_BARANGAYS];
const serviceTags = ['All tags', ...tags.filter((tag) => tag.tag_type === 'service').map((tag) => tag.tag_name)];

function navForRole(role: Role): NavItem[] {
  if (role === 'Owner') return [{ href: '/owner', label: 'Overview', icon: LayoutDashboard }, { href: '/owner/calendar', label: 'Calendar', icon: CalendarDays }, { href: '/owner/shop', label: 'Shop profile', icon: Store }, { href: '/owner/walkins', label: 'Walk-ins', icon: Users }, { href: '/owner/reports', label: 'Reports', icon: BarChart3 }];
  if (role === 'Admin') return [{ href: '/admin', label: 'Verification', icon: ShieldCheck }, { href: '/admin/tags', label: 'Tag list', icon: Tag }, { href: '/browse', label: 'Public listings', icon: Store }];
  if (role === 'Customer') return [{ href: '/', label: 'Home', icon: Home }, { href: '/browse', label: 'Browse shops', icon: Store }, { href: '/favorites', label: 'Saved shops', icon: Bookmark }, { href: '/bookings', label: 'My bookings', icon: CalendarDays }, { href: '/profile', label: 'Profile', icon: UserRound }];
  return [{ href: '/', label: 'Home', icon: Home }, { href: '/browse', label: 'Browse shops', icon: Store }, { href: '/favorites', label: 'Saved shops', icon: Bookmark }, { href: '/login', label: 'Sign in', icon: LogIn }];
}

const FAVORITES_STORAGE_KEY = 'barbersync-favorite-shops';
const FAVORITES_EVENT = 'barbersync-favorites-changed';
const BOOKINGS_UNREAD_KEY = 'barbersync-bookings-unread';
const BOOKINGS_EVENT = 'barbersync-bookings-changed';
const TOAST_EVENT = 'barbersync-toast';

function readBookingsUnreadCount(): number {
  if (typeof window === 'undefined') return 0;
  const parsed = Number(window.localStorage.getItem(BOOKINGS_UNREAD_KEY) ?? '0');
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function bumpBookingsUnread(): void {
  if (typeof window === 'undefined') return;
  const next = readBookingsUnreadCount() + 1;
  window.localStorage.setItem(BOOKINGS_UNREAD_KEY, String(next));
  window.dispatchEvent(new Event(BOOKINGS_EVENT));
}

function clearBookingsUnread(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(BOOKINGS_UNREAD_KEY, '0');
  window.dispatchEvent(new Event(BOOKINGS_EVENT));
}

function readFavoriteShopIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(FAVORITES_STORAGE_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}
function FavoriteButton({ shopId, className = '' }: { shopId: string; className?: string }): JSX.Element {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const sync = (): void => setSaved(readFavoriteShopIds().includes(shopId));
    sync();
    window.addEventListener(FAVORITES_EVENT, sync);
    return () => window.removeEventListener(FAVORITES_EVENT, sync);
  }, [shopId]);
  function toggle(event: React.MouseEvent<HTMLButtonElement>): void {
    event.preventDefault();
    event.stopPropagation();
    const ids = readFavoriteShopIds();
    const isRemoving = ids.includes(shopId);
    const next = isRemoving ? ids.filter((id) => id !== shopId) : [...ids, shopId];
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
    setSaved(!isRemoving);
    window.dispatchEvent(new Event(FAVORITES_EVENT));
    const shopName = shops.find((item) => item.shop_id === shopId)?.shop_name ?? 'Shop';
    window.dispatchEvent(
      new CustomEvent<{ message: string; href?: string; actionLabel?: string }>(TOAST_EVENT, {
        detail: isRemoving
          ? { message: `${shopName} removed from Saved shops.` }
          : { message: `${shopName} saved to Saved shops.`, href: '/favorites', actionLabel: 'View saved' },
      }),
    );
  }
  return <button type="button" onClick={toggle} className={`grid h-10 w-10 place-items-center rounded-xl border shadow-sm backdrop-blur transition hover:-translate-y-0.5 ${saved ? 'border-accent bg-accent text-white shadow-md hover:bg-[#aa4930] hover:text-white dark:bg-accent dark:text-white' : 'border-line bg-white/90 text-muted hover:border-accent hover:text-accent dark:bg-ink/90'} ${className}`} aria-pressed={saved} aria-label={saved ? 'Remove shop from saved shops' : 'Save shop to favorites'} title={saved ? 'Remove from saved shops' : 'Save shop'}><Bookmark size={17} fill={saved ? 'currentColor' : 'none'} /><span className="sr-only">{saved ? 'Saved' : 'Save shop'}</span></button>;
}

function Toast({ message, href, actionLabel, onClose }: { message: string; href?: string; actionLabel?: string; onClose: () => void }): JSX.Element {
  return <div className="fixed bottom-20 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white shadow-soft sm:bottom-5" role="status"><Check size={16} className="shrink-0 text-[#9ee3c1]" /><span className="flex-1">{message}</span>{href && actionLabel ? <Link href={href} onClick={onClose} className="shrink-0 rounded-lg bg-accent px-2.5 py-1 text-xs font-bold text-white hover:bg-[#aa4930]">{actionLabel}</Link> : null}<button type="button" onClick={onClose} aria-label="Close notification"><X size={15} /></button></div>;
}

function playBookingConfirmationSound(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const now = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    gain.connect(context.destination);
    [660, 880].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, now + index * 0.08);
      oscillator.connect(gain);
      oscillator.start(now + index * 0.08);
      oscillator.stop(now + 0.22 + index * 0.08);
    });
    window.setTimeout(() => { void context.close(); }, 600);
  } catch {
    // Browsers may block audio until a user gesture; the confirmation bubble remains the visual fallback.
  }
}

function BookingConfirmationBubble({ reservation, onClose }: { reservation: Reservation; onClose: () => void }): JSX.Element {
  const [minimized, setMinimized] = useState(false);
  if (minimized) return <div className="fixed bottom-20 right-4 z-50 sm:bottom-5"><button className="flex items-center gap-2 rounded-full border border-[#b9dfc9] bg-mint px-4 py-3 text-sm font-bold text-mint-ink shadow-soft transition hover:-translate-y-0.5" type="button" onClick={() => setMinimized(false)} aria-label="Expand booking confirmation"><Check size={16} />Booking confirmed <ChevronRight size={15} /></button></div>;
  return <aside className="fixed bottom-20 right-4 z-50 w-[min(92vw,360px)] rounded-2xl border border-[#b9dfc9] bg-mint p-4 text-sm shadow-[0_18px_45px_rgba(32,37,37,.18)] fade-in sm:bottom-5" role="status" aria-live="polite"><div className="flex items-start justify-between gap-3"><div className="flex items-start gap-3"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-mint-ink"><Check size={17} /></div><div><div className="eyebrow text-mint-ink">Booking confirmation</div><div className="mt-1 font-black">Your time is held.</div></div></div><div className="flex items-center gap-1"><button className="grid h-8 w-8 place-items-center rounded-lg text-mint-ink transition hover:bg-white/70" type="button" onClick={() => setMinimized(true)} aria-label="Minimize booking confirmation" title="Minimize"><Minus size={15} /></button><button className="grid h-8 w-8 place-items-center rounded-lg text-mint-ink transition hover:bg-white/70" type="button" onClick={onClose} aria-label="Close booking confirmation" title="Close"><X size={15} /></button></div></div><p className="mt-3 leading-5 text-mint-ink">Show this booking reference at the shop. Payment is handled on-premise.</p><div className="mt-3 rounded-lg bg-white/70 px-3 py-2 font-mono text-xs font-bold text-ink">{reservation.reservation_id}</div></aside>;
}

function AccessCard({ role, onRole }: { role: Role; onRole: (role: Role) => void }): JSX.Element {
  return <div className="surface p-5"><div className="eyebrow">Role access</div><h3 className="mt-2 text-xl font-black">This screen needs a {role} login</h3><p className="mt-2 text-sm leading-6 text-muted">Use the role switcher in the top bar to access each workspace. Guest browsing stays public.</p><div className="mt-4 flex flex-wrap gap-2"><button className="btn-primary" onClick={() => onRole(role)}>Switch to {role}</button><Link className="btn-secondary" href="/login">Open login</Link></div></div>;
}

function ShopCard({ shop, compact = false }: { shop: ShopCardData; compact?: boolean }): JSX.Element {
  const photo = shopPhotos.find((item) => item.shop_id === shop.shop_id);
  return <div className="relative"><Link href={`/shops/${shop.shop_id}`} className={`surface group block overflow-hidden transition hover:-translate-y-0.5 hover:border-accent/40 ${compact ? 'p-3' : 'p-3'}`}><ShopVisual name={shop.shop_name} photoUrl={photo?.photo_url} /><div className="p-2 pb-1"><div className="flex items-start justify-between gap-3 pr-10"><div><h3 className="font-black tracking-tight group-hover:text-accent">{shop.shop_name}</h3><LocationLine barangay={shop.barangay} address={shop.address} /></div><span className="mt-0.5 shrink-0 text-sm font-black">{shop.rating.toFixed(1)}</span></div><div className="mt-2 flex items-center gap-2"><Stars rating={shop.rating} size={13} /><span className="text-xs text-muted">{shop.reviewCount} reviews</span></div><div className="mt-3 flex flex-wrap gap-1.5">{shop.tags.slice(0, compact ? 2 : 3).map((tag) => <span key={tag} className="chip">{tag}</span>)}</div><div className="mt-3 flex flex-wrap items-center justify-between gap-2">{shop.verified_pin ? <div className="flex items-center gap-1.5 text-xs font-bold text-mint-ink"><ShieldCheck size={14} />Verified shop</div> : <span />}{shop.distanceKm !== undefined ? <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold text-accent"><MapPin size={11} />{shop.distanceKm.toFixed(1)} km away</span> : null}</div></div></Link><FavoriteButton shopId={shop.shop_id} className="absolute right-5 top-5 z-10" /></div>;
}

function HomeView({ role, offline, customerId }: { role: Role; offline: boolean; customerId: string }): JSX.Element {
  const recommendations = role === 'Customer' ? recommendedShops(customerId) : [];
  return <div className="space-y-10 fade-in"><section className="grid gap-6 lg:grid-cols-[1.1fr_.9fr] lg:items-stretch"><div className="relative overflow-hidden rounded-3xl border border-line bg-white p-6 text-ink shadow-soft transition-colors duration-200 dark:bg-ink dark:text-white sm:p-10"><div className="absolute -right-16 -top-16 h-56 w-56 rounded-full border-[28px] border-accent/15 dark:border-accent/30" /><div className="absolute -bottom-16 -left-10 h-44 w-44 rounded-full border-[20px] border-ink/[0.06] dark:border-white/10" /><div className="relative max-w-xl"><h1 className="text-4xl font-black leading-[1.03] tracking-[-0.05em] sm:text-6xl">Your next good cut is closer than you think.</h1><p className="mt-5 max-w-md text-sm leading-7 text-muted dark:text-white/70">Find, book and manage barbershops in Talisay City—by barangay, service and the people who know the craft.</p><div className="mt-8 flex flex-wrap gap-3"><Link className="btn-primary group min-h-12 w-full bg-accent px-6 text-base shadow-[0_12px_28px_rgba(199,91,61,0.28)] hover:shadow-[0_16px_34px_rgba(199,91,61,0.38)] sm:w-auto" href="/browse">Browse verified shops <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" /></Link></div><div className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-xs text-muted dark:text-white/60"><span className="flex items-center gap-2"><ShieldCheck size={15} className="text-mint-ink dark:text-[#a6e5c7]" />Verified listings only</span><span className="flex items-center gap-2"><Clock3 size={15} className="text-accent dark:text-[#f7b7a2]" />Pay on-premise</span></div></div></div><div className="surface flex flex-col justify-between p-6 sm:p-8"><div className="flex items-center justify-between"><div><div className="eyebrow">Local pulse</div><h2 className="mt-2 text-2xl font-black">Talisay, in your rhythm.</h2></div><div className="grid h-11 w-11 place-items-center rounded-xl bg-accent-soft text-accent"><Activity size={21} /></div></div><div className="mt-8 grid grid-cols-2 gap-3"><div className="rounded-xl bg-canvas p-4"><div className="text-3xl font-black">{shops.filter((shop) => shop.verification_status === 'Verified').length}</div><div className="mt-1 text-xs font-semibold text-muted">verified shops</div></div><div className="rounded-xl bg-canvas p-4"><div className="text-3xl font-black">{reviews.length}+</div><div className="mt-1 text-xs font-semibold text-muted">local reviews</div></div></div><div className="mt-7 border-t border-line pt-5"><div className="flex items-center justify-between text-xs font-bold"><span>Popular today</span><Link href="/browse" className="text-accent hover:underline">See all</Link></div><div className="mt-3 space-y-3">{searchShops().slice(0, 3).map((shop) => <Link key={shop.shop_id} href={`/shops/${shop.shop_id}`} className="flex items-center justify-between gap-3 rounded-xl p-2 transition hover:bg-canvas"><span className="truncate text-sm font-bold">{shop.shop_name}</span><span className="flex shrink-0 items-center gap-1 text-xs font-bold"><StarDot />{shop.rating.toFixed(1)}</span></Link>)}</div></div></div></section>{offline ? <ErrorState title="You are offline" description="BarberSync requires an internet connection. Your current view is still visible, but fresh listings and booking changes need connectivity." /> : null}{role === 'Customer' ? <section className="space-y-4"><PageTitle eyebrow="For you" title="Recommended around Talisay" description="A simple rules-based match from your preferred services, clientele tags and local ratings." action={<Link href="/profile" className="btn-secondary">Edit preferences <Pencil size={15} /></Link>} /><div className="grid gap-4 md:grid-cols-3">{recommendations.map((shop) => <div key={shop.shop_id} className="space-y-2"><ShopCard shop={shop} compact /><p className="px-2 text-xs font-semibold text-accent">{shop.reason}</p></div>)}</div></section> : <section className="grid gap-4 md:grid-cols-3"><InfoCard icon={<Search size={18} />} title="Discover by barangay" description="See verified shop profiles, services, prices, photos and reviews without maps or GPS." /><InfoCard icon={<CalendarDays size={18} />} title="Hold a real slot" description="Choose a service, barber, date and fixed 60-minute slot. Double-booking is blocked." /><InfoCard icon={<UserRound size={18} />} title="Your role, your view" description="Use the role switcher to access customer, owner and platform admin workspaces." /></section>}</div>;
}

function StarDot(): JSX.Element { return <span className="text-accent">★</span>; }
function InfoCard({ icon, title, description }: { icon: ReactNode; title: string; description: string }): JSX.Element { return <div className="surface p-5"><div className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent">{icon}</div><h3 className="mt-4 font-black">{title}</h3><p className="mt-2 text-sm leading-6 text-muted">{description}</p></div>; }

function BrowseView({ offline }: { offline: boolean }): JSX.Element {
  const [query, setQuery] = useState('');
  const [barangay, setBarangay] = useState('All barangays');
  const [tag, setTag] = useState('All tags');
  const [sort, setSort] = useState('rating');
  const [loading, setLoading] = useState(true);
  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  useEffect(() => {
    setLoading(true);
    const timer = window.setTimeout(() => setLoading(false), 180);
    return () => window.clearTimeout(timer);
  }, [query, barangay, tag, sort, userCoords]);

  function requestNearMe(): void {
    setSort('nearest');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setUserCoords(TALISAY_CENTER);
      setLocationNotice('GPS unavailable — showing distances from Talisay City center (6115).');
      return;
    }
    setLocating(true);
    setLocationNotice('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
      },
      () => {
        setUserCoords(TALISAY_CENTER);
        setLocationNotice('Location permission unavailable — showing distances from Talisay City center (6115).');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  function handleSortChange(nextSort: string): void {
    if (nextSort === 'nearest') {
      if (!userCoords) requestNearMe();
      else setSort('nearest');
      return;
    }
    setSort(nextSort);
  }

  const results = useMemo(() => searchShops(query, barangay, tag, sort, userCoords), [query, barangay, tag, sort, userCoords]);
  const mapMarkers = useMemo(
    () =>
      results
        .filter((shop) => shop.latitude !== null && shop.longitude !== null)
        .map((shop) => ({
          id: shop.shop_id,
          lat: shop.latitude as number,
          lng: shop.longitude as number,
          title: shop.shop_name,
          subtitle: `${shop.barangay} · ★ ${shop.rating.toFixed(1)}`,
          href: `/shops/${shop.shop_id}`,
        })),
    [results],
  );
  return <div className="space-y-7 fade-in"><PageTitle eyebrow="Public discovery" title="Browse verified shops" description="Talisay City only. Use the details that matter: barangay, address, landmark, services and reviews." action={<div className="flex flex-wrap gap-2"><div className="inline-flex rounded-xl border border-line bg-white p-1 dark:bg-ink"><button type="button" className={`min-h-9 rounded-lg px-3 text-xs font-bold transition ${viewMode === 'list' ? 'bg-accent text-white' : 'text-muted hover:text-ink'}`} onClick={() => setViewMode('list')}>List</button><button type="button" className={`min-h-9 rounded-lg px-3 text-xs font-bold transition ${viewMode === 'map' ? 'bg-accent text-white' : 'text-muted hover:text-ink'}`} onClick={() => setViewMode('map')}>Map</button></div><button type="button" className={sort === 'nearest' ? 'btn-primary' : 'btn-secondary'} onClick={requestNearMe} disabled={locating}><Crosshair size={15} />{locating ? 'Locating…' : 'Near me'}</button></div>} />{offline ? <ErrorState /> : null}<div className="surface p-4"><div className="grid gap-3 md:grid-cols-[1.4fr_1fr_1fr_auto]"><label className="relative block"><span className="sr-only">Search shops</span><Search className="absolute left-3 top-3.5 text-muted" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} className="field pl-10" placeholder="Search shop, service or barangay" /></label><label><span className="sr-only">Barangay</span><select value={barangay} onChange={(event) => setBarangay(event.target.value)} className="field"><option>{barangay}</option>{barangays.filter((item) => item !== barangay).map((item) => <option key={item}>{item}</option>)}</select></label><label><span className="sr-only">Tags</span><select value={tag} onChange={(event) => setTag(event.target.value)} className="field"><option>{tag}</option>{serviceTags.filter((item) => item !== tag).map((item) => <option key={item}>{item}</option>)}</select></label><label><span className="sr-only">Sort</span><select value={sort} onChange={(event) => handleSortChange(event.target.value)} className="field"><option value="rating">Top rated</option><option value="nearest">Nearest</option><option value="name">Name A–Z</option></select></label></div><div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted"><span className="flex items-center gap-2"><Filter size={14} />{results.length} verified shops match your criteria</span>{locationNotice ? <span className="font-semibold text-accent">{locationNotice}</span> : null}</div></div>{loading || locating ? <LoadingState /> : results.length ? (viewMode === 'map' ? <div className="surface p-4"><ShopMap latitude={TALISAY_CENTER.lat} longitude={TALISAY_CENTER.lng} heightClassName="h-[460px]" markers={mapMarkers} /></div> : <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{results.map((shop) => <ShopCard key={shop.shop_id} shop={shop} />)}</div>) : <EmptyState title="No verified shops match yet" description="Try a wider search or choose All barangays. Only approved Talisay City shops appear in public listings." action={<button className="btn-secondary" onClick={() => { setQuery(''); setBarangay('All barangays'); setTag('All tags'); }}>Clear filters</button>} />}</div>;
}

function FavoritesView(): JSX.Element {
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  useEffect(() => {
    const sync = (): void => setFavoriteIds(readFavoriteShopIds());
    sync();
    window.addEventListener(FAVORITES_EVENT, sync);
    return () => window.removeEventListener(FAVORITES_EVENT, sync);
  }, []);
  const savedShops = shops.filter((shop) => shop.verification_status === 'Verified' && favoriteIds.includes(shop.shop_id)).map(getShopCardData);
  return <div className="space-y-7 fade-in"><PageTitle eyebrow="Your directory" title="Saved shops" description="Keep your preferred Talisay City barbershops close at hand." action={<Link className="btn-secondary" href="/browse">Browse shops <ArrowRight size={15} /></Link>} />{savedShops.length ? <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{savedShops.map((shop) => <ShopCard key={shop.shop_id} shop={shop} />)}</div> : <EmptyState title="No saved shops yet" description="Use the bookmark on any verified shop card or profile to build your shortlist." action={<Link className="btn-primary" href="/browse">Find a shop <Search size={15} /></Link>} />}</div>;
}
function BookingWizard({ shopId, customerId, onSuccess }: { shopId: string; customerId: string; onSuccess: (reservation: Reservation) => void }): JSX.Element {
  const shop = shops.find((item) => item.shop_id === shopId); const shopServices = services.filter((service) => service.shop_id === shopId); const shopBarbers = barbers.filter((barber) => barber.shop_id === shopId);
  const [step, setStep] = useState(1); const [serviceId, setServiceId] = useState(shopServices[0]?.service_id ?? ''); const [barberId, setBarberId] = useState(shopBarbers[0]?.barber_id ?? ''); const [date, setDate] = useState('2026-10-12'); const [time, setTime] = useState(''); const [error, setError] = useState('');
  const slots = getAvailableSlots(shopId, barberId, date);
  const service = shopServices.find((item) => item.service_id === serviceId); const barber = shopBarbers.find((item) => item.barber_id === barberId);
  function confirm(): void { try { const reservation = requireReservation(customerId, shopId, barberId, serviceId, date, time); onSuccess(reservation); } catch (caught) { setError(caught instanceof Error ? caught.message : 'Unable to reserve this slot.'); } }
  return <div className="surface p-5 sm:p-6"><div className="flex items-center justify-between"><div><div className="eyebrow">Reservation</div><h3 className="mt-2 text-xl font-black">Reserve at {shop?.shop_name}</h3></div><span className="chip">Step {step} of 4</span></div><div className="mt-5 flex gap-1">{['Service', 'Barber', 'Date', 'Confirm'].map((label, index) => <div key={label} className={`h-1.5 flex-1 rounded-full ${index < step ? 'bg-accent' : 'bg-line'}`} title={label} />)}</div>{error ? <div className="mt-4"><ErrorState title="Slot not confirmed" description={error} /></div> : null}<div className="mt-6">{step === 1 ? <div><label className="eyebrow">Choose a service</label><div className="mt-3 grid gap-2">{shopServices.map((item) => <button key={item.service_id} onClick={() => { setServiceId(item.service_id); setStep(2); }} className={`flex min-h-14 items-center justify-between rounded-xl border p-3 text-left transition ${item.service_id === serviceId ? 'border-accent bg-accent-soft' : 'border-line hover:border-accent/50'}`}><span className="font-bold">{item.service_name}</span><span className="text-sm font-black">₱{item.price.toLocaleString()}</span></button>)}</div></div> : null}{step === 2 ? <div><label className="eyebrow">Choose a preferred barber</label><div className="mt-3 grid gap-2">{shopBarbers.map((item) => <button key={item.barber_id} onClick={() => { setBarberId(item.barber_id); setStep(3); }} className={`flex min-h-14 items-center justify-between rounded-xl border p-3 text-left transition ${item.barber_id === barberId ? 'border-accent bg-accent-soft' : 'border-line hover:border-accent/50'}`}><span className="font-bold">{item.barber_name}</span><span className="text-xs text-muted">Barber profile</span></button>)}</div><button className="btn-quiet mt-3" onClick={() => setStep(1)}>Back</button></div> : null}{step === 3 ? <div><label className="eyebrow" htmlFor="date">Choose a date</label><input id="date" type="date" min="2026-10-08" value={date} onChange={(event) => { setDate(event.target.value); setTime(''); }} className="field mt-3" /><div className="mt-5 flex items-center justify-between"><span className="eyebrow">Available 60-minute slots</span><span className="text-xs text-muted">Booked slots are disabled</span></div><div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">{slots.map((slot) => <button key={slot} onClick={() => { setTime(slot); setStep(4); }} className="min-h-11 rounded-xl border border-line bg-white text-sm font-bold transition hover:border-accent hover:text-accent">{slot}</button>)}</div>{slots.length === 0 ? <EmptyState title="No open slots" description="This barber may be closed or fully booked for the selected date. Try another date or barber." /> : null}<button className="btn-quiet mt-3" onClick={() => setStep(2)}>Back</button></div> : null}{step === 4 ? <div><label className="eyebrow">Confirm request</label><div className="mt-3 rounded-xl bg-canvas p-4"><div className="flex justify-between gap-4"><span className="text-sm text-muted">Service</span><span className="text-sm font-bold">{service?.service_name}</span></div><div className="mt-3 flex justify-between gap-4"><span className="text-sm text-muted">Barber</span><span className="text-sm font-bold">{barber?.barber_name}</span></div><div className="mt-3 flex justify-between gap-4"><span className="text-sm text-muted">When</span><span className="text-sm font-bold">{date} at {time}</span></div><div className="mt-3 flex justify-between gap-4 border-t border-line pt-3"><span className="text-sm text-muted">Pay</span><span className="text-sm font-bold">On-premise</span></div></div><div className="mt-4 flex gap-2"><button className="btn-secondary" onClick={() => setStep(3)}>Back</button><button className="btn-primary flex-1" onClick={confirm}>Confirm reservation <Check size={16} /></button></div></div> : null}</div></div>;
}

function requireReservation(customerId: string, shopId: string, barberId: string, serviceId: string, date: string, time: string): Reservation { return createReservation(customerId, shopId, barberId, serviceId, date, time, 'online'); }

function ShopView({ shopId, role, onRole, onToast, customerId }: { shopId: string; role: Role; onRole: (role: Role) => void; onToast: (message: string) => void; customerId: string }): JSX.Element {
  const selectedShop = shops.find((item) => item.shop_id === shopId && item.verification_status === 'Verified') ?? shops.find((item) => item.verification_status === 'Verified'); if (!selectedShop) return <EmptyState title="Shop not found" description="This profile is not available in the public directory." action={<Link className="btn-secondary" href="/browse">Back to browse</Link>} />; const shop = selectedShop; const [booking, setBooking] = useState(false); const [success, setSuccess] = useState<Reservation | null>(null); const [reviewVersion, setReviewVersion] = useState(0); const [rating, setRating] = useState(5); const [comment, setComment] = useState('');
  const card = getShopCardData(shop); const shopReviews = getShopReviews(shop.shop_id); const shopBarbers = barbers.filter((item) => item.shop_id === shop.shop_id); const shopServices = services.filter((item) => item.shop_id === shop.shop_id); const photos = shopPhotos.filter((item) => item.shop_id === shop.shop_id); void reviewVersion;
  const activeShopBookings = role === 'Customer' ? getCustomerBookings(customerId).filter((item) => item.shop_id === shop.shop_id && item.status === 'Confirmed') : [];
  const latestBooking = success ?? activeShopBookings[0] ?? null;
  const latestService = latestBooking ? shopServices.find((item) => item.service_id === latestBooking.service_id) : null;
  const latestBarber = latestBooking ? shopBarbers.find((item) => item.barber_id === latestBooking.barber_id) : null;
  function postReview(event: FormEvent): void { event.preventDefault(); try { addReview(customerId, shop.shop_id, rating, comment || null); setComment(''); setReviewVersion((value) => value + 1); onToast('Review published immediately.'); } catch (error) { onToast(error instanceof Error ? error.message : 'Review could not be published.'); } }
  return <div className="space-y-7 fade-in"><Link href="/browse" className="inline-flex items-center gap-2 text-sm font-bold text-muted hover:text-accent">← Back to verified shops</Link><section className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]"><div><ShopVisual name={shop.shop_name} photoUrl={photos[0]?.photo_url} tall /><div className="mt-4 grid grid-cols-2 gap-3">{photos.slice(1).map((photo) => <ShopVisual key={photo.photo_id} name={photo.caption ?? 'Shop photo'} photoUrl={photo.photo_url} />)}</div></div><div className="surface p-6"><div className="flex items-center justify-between gap-3"><div className="flex flex-wrap items-center gap-2"><StatusPill tone="success"><ShieldCheck size={12} />Verified pin active</StatusPill><span className="chip">Talisay City</span></div><FavoriteButton shopId={shop.shop_id} /></div><h1 className="mt-4 text-3xl font-black tracking-[-0.04em]">{shop.shop_name}</h1><div className="mt-3"><LocationLine barangay={shop.barangay} address={shop.address} /></div><p className="mt-4 text-sm leading-7 text-muted">{shop.description}</p><div className="mt-4 rounded-xl bg-canvas p-3 text-sm"><div className="eyebrow">Landmark</div><div className="mt-1 font-bold">{shop.landmark ?? 'Pinned on map'}</div></div><div className="mt-4"><div className="mb-2 eyebrow">Shop location</div><ShopMap latitude={shop.latitude} longitude={shop.longitude} label={shop.shop_name} heightClassName="h-48" /></div>{(() => {
    const socialEntries = [
      ['Facebook', shop.social_links?.facebook],
      ['Instagram', shop.social_links?.instagram],
      ['TikTok', shop.social_links?.tiktok],
      ['Website', shop.social_links?.website],
    ].filter((entry): entry is [string, string] => Boolean(entry[1]));
    return socialEntries.length ? (
      <div className="mt-4">
        <div className="eyebrow">Social media &amp; links</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {socialEntries.map(([label, href]) => (
            <a key={label} href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-bold text-ink transition hover:border-accent hover:text-accent">
              <Globe size={12} className="text-accent" />
              {label}
              <ExternalLink size={11} className="text-muted" />
            </a>
          ))}
        </div>
      </div>
    ) : null;
  })()}<div className="mt-5 flex items-center gap-3"><Stars rating={card.rating} /><span className="font-black">{card.rating.toFixed(1)}</span><span className="text-sm text-muted">{card.reviewCount} reviews</span></div><div className="mt-5 flex flex-wrap gap-2">{card.tags.map((tag) => <span key={tag} className="chip">{tag}</span>)}</div>{role === 'Customer' ? (
    <div className="mt-6 space-y-3">
      {latestBooking ? (
        <div className="rounded-2xl border border-[#b9dfc9] bg-mint p-4 text-sm text-mint-ink">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-black">
              <Check size={16} />
              You already booked this shop
            </span>
            <span className="font-mono text-xs font-bold">{latestBooking.reservation_id}</span>
          </div>
          <p className="mt-1.5 text-xs leading-5">
            {latestService?.service_name ?? 'Service'} with {latestBarber?.barber_name ?? 'Barber'} on{' '}
            <b>{latestBooking.reservation_date}</b> at <b>{latestBooking.reservation_time}</b>.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/bookings" className="btn-secondary min-h-9 px-3 text-xs">
              View in My bookings <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      ) : null}
      <button className="btn-primary w-full" onClick={() => { setBooking(true); setSuccess(null); }}>
        {latestBooking ? 'Book another slot' : 'Book a service'} <CalendarDays size={16} />
      </button>
    </div>
  ) : role === 'Guest' ? <div className="mt-6 rounded-xl border border-line bg-canvas p-4 text-sm"><div className="font-bold">Ready to reserve?</div><p className="mt-1 text-muted">Sign in as a Customer to choose a service, barber and available slot.</p><button className="btn-secondary mt-3" onClick={() => onRole('Customer')}>Switch to Customer</button></div> : null}</div></section>{success ? <BookingConfirmationBubble reservation={success} onClose={() => setSuccess(null)} /> : null}{booking && !success ? <BookingWizard shopId={shop.shop_id} customerId={customerId} onSuccess={(reservation) => { playBookingConfirmationSound(); bumpBookingsUnread(); setSuccess(reservation); setBooking(false); window.dispatchEvent(new CustomEvent<{ message: string; href?: string; actionLabel?: string }>(TOAST_EVENT, { detail: { message: 'Booking confirmed! Added to My bookings.', href: '/bookings', actionLabel: 'View bookings' } })); }} /> : null}<section className="grid gap-5 lg:grid-cols-[1fr_.9fr]"><div className="surface p-5"><div className="flex items-center justify-between"><div><div className="eyebrow">Services</div><h2 className="mt-2 text-xl font-black">Prices in PHP</h2></div><span className="chip">{shopServices.length} services</span></div><div className="mt-4 divide-y divide-line">{shopServices.map((service) => <div key={service.service_id} className="flex items-center justify-between gap-3 py-3"><div><div className="font-bold">{service.service_name}</div><div className="text-xs text-muted">Fixed 60-minute booking slot</div></div><div className="font-black">₱{service.price.toLocaleString()}</div></div>)}</div><div className="mt-5 border-t border-line pt-5"><div className="eyebrow">Barbers</div><div className="mt-3 flex flex-wrap gap-2">{shopBarbers.map((barber) => <span className="chip" key={barber.barber_id}>{barber.barber_name}</span>)}</div></div></div><div className="surface p-5"><div className="eyebrow">Shop hours</div><h2 className="mt-2 text-xl font-black">Open each day</h2><div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 text-sm">{shopHours.filter((item) => item.shop_id === shop.shop_id).map((hours) => <div key={hours.shop_hours_id} className="flex justify-between gap-2 border-b border-line pb-2"><span className="text-muted">{hours.day_of_week.slice(0, 3)}</span><span className="font-bold">{hours.open_time}–{hours.close_time}</span></div>)}</div></div></section><section className="grid gap-5 lg:grid-cols-[1fr_.9fr]"><div className="surface p-5"><div className="flex items-center justify-between"><div><div className="eyebrow">Customer reviews</div><h2 className="mt-2 text-xl font-black">What customers say</h2></div><span className="chip">Publishes immediately</span></div><div className="mt-4 space-y-4">{shopReviews.slice(0, 5).map((review) => <div key={review.review_id} className="border-b border-line pb-4 last:border-0"><div className="flex items-center justify-between gap-3"><div className="font-bold">{customers.find((customer) => customer.customer_id === review.customer_id)?.customer_name ?? 'Customer'}</div><Stars rating={review.rating} size={13} /></div><p className="mt-1 text-sm leading-6 text-muted">{review.comment ?? 'No comment added.'}</p><div className="mt-1 text-xs text-muted">{review.review_date}</div></div>)}</div></div><div className="surface p-5">{role === 'Customer' ? <form onSubmit={postReview}><div className="eyebrow">Share your visit</div><h2 className="mt-2 text-xl font-black">Post a review</h2><label className="mt-4 block text-sm font-bold">Rating<div className="mt-2 flex gap-1">{[1, 2, 3, 4, 5].map((value) => <button type="button" key={value} onClick={() => setRating(value)} aria-label={`${value} stars`}><StarDotLarge active={value <= rating} /></button>)}</div></label><label className="mt-4 block text-sm font-bold" htmlFor="comment">Comment <span className="font-normal text-muted">(optional)</span><textarea id="comment" value={comment} onChange={(event) => setComment(event.target.value)} className="field mt-2 min-h-24 py-3" placeholder="What stood out?" /></label><button className="btn-primary mt-4 w-full" type="submit">Publish review <MessageSquareText size={15} /></button></form> : <div><div className="eyebrow">Customer access</div><h2 className="mt-2 text-xl font-black">Have a visit to share?</h2><p className="mt-2 text-sm leading-6 text-muted">Guests can read reviews. A Customer login is required to post a 1–5 star rating and optional comment.</p><button className="btn-secondary mt-4" onClick={() => onRole('Customer')}>Switch to Customer</button></div>}</div></section></div>;
}
function StarDotLarge({ active }: { active: boolean }): JSX.Element { return <span className={`grid h-10 w-10 place-items-center rounded-xl border ${active ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted'}`}><span className="text-lg">★</span></span>; }

function BookingsView({ role, onRole, onToast, customerId }: { role: Role; onRole: (role: Role) => void; onToast: (message: string) => void; customerId: string }): JSX.Element {
  const [version, setVersion] = useState(0); void version;
  useEffect(() => {
    if (role === 'Customer') clearBookingsUnread();
    const sync = (): void => setVersion((value) => value + 1);
    window.addEventListener(BOOKINGS_EVENT, sync);
    return () => window.removeEventListener(BOOKINGS_EVENT, sync);
  }, [role]);
  if (role !== 'Customer') return <div className="mx-auto max-w-2xl"><PageTitle eyebrow="Schedule and history" title="My bookings" description="Booking history and cancellation status belong to the logged-in Customer." /><div className="mt-6"><AccessCard role="Customer" onRole={onRole} /></div></div>;
  const bookings = getCustomerBookings(customerId);
  return <div className="space-y-7 fade-in"><PageTitle eyebrow="Customer workspace" title="My bookings" description="Your online reservations, booking references and cancellation status." action={<Link href="/browse" className="btn-primary">Find another shop <ArrowRight size={15} /></Link>} />{bookings.length ? <div className="space-y-3">{bookings.map((booking) => <BookingRow key={booking.reservation_id} booking={booking} onCancel={() => { requestCancellation(booking.reservation_id); setVersion((value) => value + 1); onToast('Cancellation request sent to the owner.'); }} onReschedule={(nextDate, nextTime) => { try { rescheduleReservation(booking.reservation_id, nextDate, nextTime); setVersion((value) => value + 1); onToast(`Rescheduled to ${nextDate} at ${nextTime}.`); } catch (err) { onToast(err instanceof Error ? err.message : 'Unable to reschedule slot.'); } }} />)}</div> : <EmptyState title="No bookings yet" description="Your confirmed reservations will appear here." action={<Link href="/browse" className="btn-primary">Browse shops</Link>} />}</div>;
}
function BookingRow({ booking, onCancel, onReschedule, owner = false, onApprove, onDecline, onComplete, onNoShow }: { booking: Reservation; onCancel?: () => void; onReschedule?: (date: string, time: string) => void; owner?: boolean; onApprove?: () => void; onDecline?: () => void; onComplete?: () => void; onNoShow?: () => void }): JSX.Element {
  const shop = shops.find((item) => item.shop_id === booking.shop_id);
  const service = services.find((item) => item.service_id === booking.service_id);
  const barber = barbers.find((item) => item.barber_id === booking.barber_id);
  const customer = customers.find((item) => item.customer_id === booking.customer_id);
  const [rescheduling, setRescheduling] = useState(false);
  const [nextDate, setNextDate] = useState(booking.reservation_date);
  const availableSlots = rescheduling ? getAvailableSlots(booking.shop_id, booking.barber_id, nextDate) : [];
  const [nextTime, setNextTime] = useState('');
  const chosenTime = availableSlots.includes(nextTime) ? nextTime : (availableSlots[0] ?? '');
  return (
    <div className="surface p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><CalendarDays size={18} /></div>
          <div>
            <div className="flex flex-wrap items-center gap-2"><h3 className="font-black">{shop?.shop_name ?? booking.shop_id}</h3><StatusPill tone={booking.status === 'Completed' ? 'success' : booking.status === 'Cancelled' ? 'muted' : booking.status === 'No-Show' ? 'danger' : 'accent'}>{booking.status}</StatusPill>{booking.booking_type === 'walk-in' ? <span className="chip">Walk-in</span> : <span className="chip">Online</span>}</div>
            <div className="mt-1 text-sm text-muted">{booking.reservation_date} at {booking.reservation_time} · {service?.service_name} with {barber?.barber_name}</div>
            {owner ? <div className="mt-1 text-xs font-semibold text-muted">Customer: {customer?.customer_name ?? booking.customer_id}</div> : null}
            <div className="mt-2 font-mono text-xs font-bold text-muted">{booking.reservation_id}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {booking.cancellation_status ? <StatusPill tone={booking.cancellation_status === 'Approved' ? 'success' : booking.cancellation_status === 'Declined' ? 'danger' : 'accent'}>Cancellation: {booking.cancellation_status}</StatusPill> : null}
          {onReschedule && booking.status === 'Confirmed' && !booking.cancellation_status ? <button type="button" className="btn-secondary" onClick={() => setRescheduling((v) => !v)}>{rescheduling ? 'Close' : 'Reschedule'}</button> : null}
          {onCancel && booking.status === 'Confirmed' && !booking.cancellation_status ? <button className="btn-secondary" onClick={onCancel}>Request cancellation</button> : null}
          {!owner && (booking.status === 'Completed' || booking.status === 'Cancelled') ? <Link href={`/shops/${booking.shop_id}`} className="btn-primary">Book again <ArrowRight size={14} /></Link> : null}
          {onApprove && booking.cancellation_status === 'Requested' ? <><button className="btn-primary" onClick={onApprove}>Approve</button><button className="btn-secondary" onClick={onDecline}>Decline</button></> : null}
          {onComplete && booking.status === 'Confirmed' ? <button className="btn-primary" onClick={onComplete}>Mark completed</button> : null}
          {onNoShow && booking.status === 'Completed' ? <button className="btn-secondary" onClick={onNoShow}>Flag no-show</button> : null}
        </div>
      </div>
      {rescheduling && onReschedule ? (
        <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-line bg-canvas p-3">
          <label className="text-xs font-bold">New date<input type="date" className="field mt-1 min-h-9 py-1 text-xs" value={nextDate} onChange={(e) => setNextDate(e.target.value)} /></label>
          <label className="text-xs font-bold">Available slot
            <select className="field mt-1 min-h-9 py-1 text-xs" value={chosenTime} onChange={(e) => setNextTime(e.target.value)} disabled={!availableSlots.length}>
              {availableSlots.length ? availableSlots.map((slot) => <option key={slot} value={slot}>{slot}</option>) : <option value="">No slots available</option>}
            </select>
          </label>
          <button type="button" className="btn-primary min-h-9 px-3 text-xs" disabled={!chosenTime} onClick={() => { onReschedule(nextDate, chosenTime); setRescheduling(false); }}>Confirm new time</button>
        </div>
      ) : null}
    </div>
  );
}

function OwnerHome({ onToast, ownerAccountId }: { onToast: (message: string) => void; ownerAccountId: string | null }): JSX.Element {
  const shop = getOwnerShop(ownerAccountId);
  const shopId = shop?.shop_id ?? 'shop-jared';
  const schedule = getShopSchedule(shopId, '2026-10-12');
  return <div className="space-y-7 fade-in"><PageTitle eyebrow="Barbershop owner" title="Good morning, owner." description="Keep your shop profile, schedule and daily decisions in one calm workspace." action={<Link href="/owner/shop" className="btn-primary"><Pencil size={15} />Manage shop</Link>} /><div className="rounded-2xl border border-[#b9dfc9] bg-mint p-4"><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 text-mint-ink" size={18} /><div><div className="font-bold text-mint-ink">{shop?.shop_name} · {shop?.verification_status ?? 'Verified'}</div><p className="mt-1 text-sm leading-6 text-mint-ink">{shop?.verification_status === 'Verified' ? 'Your shop is visible to customers with a verified pin. Keep your address and hours current.' : 'Your shop is currently awaiting admin verification before appearing in public listings.'}</p></div></div></div><div className="grid gap-4 sm:grid-cols-3"><MetricCard label="Today's bookings" value={String(schedule.length)} meta="Across all barbers" icon={<CalendarDays size={18} />} /><MetricCard label="Open requests" value={String(reservations.filter((item) => item.shop_id === shopId && item.cancellation_status === 'Requested').length)} meta="Need a decision" icon={<Clock3 size={18} />} /><MetricCard label="Reviews" value={String(reviews.filter((item) => item.shop_id === shopId).length)} meta="Publish immediately" icon={<MessageSquareText size={18} />} /></div><div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]"><div className="surface p-5"><div className="flex items-center justify-between"><div><div className="eyebrow">Schedule</div><h2 className="mt-2 text-xl font-black">Today at a glance</h2></div><Link href="/owner/calendar" className="text-sm font-bold text-accent">Open calendar</Link></div><div className="mt-4 space-y-2">{schedule.length ? schedule.slice(0, 5).map((booking) => <BookingRow key={booking.reservation_id} booking={booking} owner />) : <p className="py-4 text-sm text-muted">No bookings scheduled for today yet.</p>}</div></div><div className="surface p-5"><div className="eyebrow">Owner shortcuts</div><h2 className="mt-2 text-xl font-black">Small actions, clear records.</h2><div className="mt-4 grid gap-2"><Link className="btn-secondary justify-between" href="/owner/walkins">Record a walk-in <ChevronRight size={15} /></Link><Link className="btn-secondary justify-between" href="/owner/reports">View reports <ChevronRight size={15} /></Link><Link className="btn-secondary justify-between" href="/owner/history">Search customer history <ChevronRight size={15} /></Link></div><button className="btn-quiet mt-3 w-full" onClick={() => onToast('Owner workspace saved locally for this session.')}>Save workspace note</button></div></div></div>;
}
function MetricCard({ label, value, meta, icon }: { label: string; value: string; meta: string; icon: ReactNode }): JSX.Element { return <div className="surface p-4"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-muted">{label}</span><span className="text-accent">{icon}</span></div><div className="mt-4 text-3xl font-black">{value}</div><div className="mt-1 text-xs text-muted">{meta}</div></div>; }

function ProfilePhotoPicker({ label, name, image, onChange }: { label: string; name: string; image: string | null; onChange: (image: string | null) => void }): JSX.Element {
  function chooseImage(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    if (file.size > 2 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => onChange(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(file);
  }
  return <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-canvas p-4"><div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-white text-2xl font-black text-accent">{image ? <img src={image} alt={`${name} profile`} className="h-full w-full object-cover" /> : name.slice(0, 1).toUpperCase()}</div><div><div className="text-sm font-bold">{label}</div><p className="mt-1 text-xs leading-5 text-muted">JPG, PNG or WEBP up to 2 MB.</p><div className="mt-3 flex flex-wrap gap-2"><label className="btn-secondary min-h-9 cursor-pointer px-3 text-xs">{image ? 'Replace picture' : 'Add picture'}<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseImage} /></label>{image ? <button className="btn-quiet min-h-9 px-3 text-xs" type="button" onClick={() => onChange(null)}>Remove</button> : null}</div></div></div>;
}

function OwnerShopView({ onToast, ownerAccountId }: { onToast: (message: string) => void; ownerAccountId: string | null }): JSX.Element {
  const shop = getOwnerShop(ownerAccountId);
  const shopId = shop?.shop_id ?? 'shop-jared';
  const [newShop, setNewShop] = useState(false);
  const [shopPhoto, setShopPhoto] = useState<string | null>(null);
  const [shopName, setShopName] = useState(shop?.shop_name ?? '');
  const [barangay, setBarangay] = useState(shop?.barangay ?? '');
  const [address, setAddress] = useState(shop?.address ?? '');
  const [landmark, setLandmark] = useState(shop?.landmark ?? '');
  const [description, setDescription] = useState(shop?.description ?? '');
  const [latitude, setLatitude] = useState<number | null>(shop?.latitude ?? 10.737);
  const [longitude, setLongitude] = useState<number | null>(shop?.longitude ?? 122.967);
  const [facebook, setFacebook] = useState(shop?.social_links?.facebook ?? '');
  const [instagram, setInstagram] = useState(shop?.social_links?.instagram ?? '');
  const [tiktok, setTiktok] = useState(shop?.social_links?.tiktok ?? '');
  const [website, setWebsite] = useState(shop?.social_links?.website ?? '');
  const [shopServices, setShopServices] = useState(() => services.filter((item) => item.shop_id === shopId).map((item) => ({ ...item })));
  const [newServiceName, setNewServiceName] = useState('');
  const [newServicePrice, setNewServicePrice] = useState('200');
  const [shopBarbers, setShopBarbers] = useState(() => barbers.filter((item) => item.shop_id === shopId).map((item) => ({ ...item })));
  const [newBarberName, setNewBarberName] = useState('');
  const [hoursList, setHoursList] = useState(() => shopHours.filter((item) => item.shop_id === shopId).map((item) => ({ ...item })));
  useEffect(() => { setShopPhoto(window.localStorage.getItem(`barbersync-shop-photo-${shopId}`)); }, [shopId]);
  function updateShopPhoto(image: string | null): void { setShopPhoto(image); if (image) window.localStorage.setItem(`barbersync-shop-photo-${shopId}`, image); else window.localStorage.removeItem(`barbersync-shop-photo-${shopId}`); onToast(image ? 'Shop profile picture updated.' : 'Shop profile picture removed.'); }
  function normalizeLink(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  }
  function saveProfile(): void {
    updateShopProfile(shopId, {
      shop_name: shopName,
      barangay,
      address,
      landmark: landmark.trim() || null,
      description: description.trim() || null,
      latitude,
      longitude,
      social_links: {
        facebook: normalizeLink(facebook),
        instagram: normalizeLink(instagram),
        tiktok: normalizeLink(tiktok),
        website: normalizeLink(website),
      },
    });
    onToast('Shop profile, map pin and social links saved.');
  }
  function saveServices(): void {
    if (shopServices.some((item) => !item.service_name.trim() || Number.isNaN(item.price) || item.price < 0)) {
      onToast('Each service needs a name and a valid price.');
      return;
    }
    shopServices.forEach((item) => updateShopService(item.service_id, item.service_name.trim(), Math.round(item.price)));
    onToast('Services and prices updated.');
  }
  function handleAddService(): void {
    const trimmed = newServiceName.trim();
    const parsedPrice = Number(newServicePrice);
    if (!trimmed || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      onToast('Enter a service name and valid price.');
      return;
    }
    const created = addShopService(shopId, trimmed, Math.round(parsedPrice));
    setShopServices((current) => [...current, { ...created }]);
    setNewServiceName('');
    setNewServicePrice('200');
    onToast(`Added ${created.service_name}.`);
  }
  function handleRemoveService(serviceId: string): void {
    if (shopServices.length <= 1) {
      onToast('Keep at least one service available for booking.');
      return;
    }
    removeShopService(serviceId);
    setShopServices((current) => current.filter((item) => item.service_id !== serviceId));
    onToast('Service removed.');
  }
  function handleAddBarber(): void {
    const trimmed = newBarberName.trim();
    if (!trimmed) {
      onToast('Enter a barber name.');
      return;
    }
    const created = addShopBarber(shopId, trimmed);
    setShopBarbers((current) => [...current, { ...created }]);
    setNewBarberName('');
    onToast(`Added barber ${created.barber_name}.`);
  }
  function handleRemoveBarber(barberId: string): void {
    if (shopBarbers.length <= 1) {
      onToast('Keep at least one barber available for booking.');
      return;
    }
    removeShopBarber(barberId);
    setShopBarbers((current) => current.filter((item) => item.barber_id !== barberId));
    onToast('Barber removed.');
  }
  function saveHours(): void {
    hoursList.forEach((entry) => updateShopHours(entry.shop_hours_id, entry.open_time, entry.close_time));
    onToast('Shop hours updated.');
  }
  return <div className="space-y-7 fade-in"><PageTitle eyebrow="Shop profile" title="Shop profile" description="Owners manage the public details and map pin customers use to decide and book." action={<button className="btn-primary" onClick={() => { submitShopRegistration(ownerAccountId ?? 'acc-owner', 'New Talisay Shop', 'Barangay Zone 3'); setNewShop(true); onToast('Shop registration saved as Pending.'); }}><Plus size={15} />Submit another shop</button>} />{newShop ? <div className="rounded-2xl border border-[#f1c8bf] bg-[#fff7f4] p-4 text-sm text-[#8e4437]"><b>Pending registration created.</b> It will not appear publicly until the admin verifies the Talisay City address.</div> : null}<div className="grid gap-5 lg:grid-cols-[1fr_.8fr]"><div className="surface p-5"><div className="flex items-center justify-between"><div><div className="eyebrow">Public profile</div><h2 className="mt-2 text-xl font-black">{shopName || shop?.shop_name}</h2></div><StatusPill tone={shop?.verification_status === 'Verified' ? 'success' : 'accent'}>{shop?.verification_status ?? 'Pending'}</StatusPill></div><div className="mt-5 space-y-4"><ProfilePhotoPicker label="Shop profile picture" name={shopName || shop?.shop_name || 'Shop'} image={shopPhoto} onChange={updateShopPhoto} /><div className="grid gap-4 sm:grid-cols-2"><EditableField label="Shop name" value={shopName} onChange={setShopName} /><label className="block text-sm font-bold">Barangay<select className="field mt-2" value={barangay} onChange={(event) => setBarangay(event.target.value)}>{TALISAY_BARANGAYS.map((item) => <option key={item}>{item}</option>)}</select></label><EditableField label="Address" value={address} onChange={setAddress} /><EditableField label="Landmark (optional)" value={landmark} onChange={setLandmark} /></div></div><div className="mt-4"><div className="mb-2 text-sm font-bold">Shop location pin (Talisay City 6115)</div><ShopMap interactive latitude={latitude} longitude={longitude} onChange={(lat, lng) => { setLatitude(lat); setLongitude(lng); }} /></div><label className="mt-4 block text-sm font-bold">Description<textarea className="field mt-2 min-h-24 py-3" value={description} onChange={(event) => setDescription(event.target.value)} /></label><div className="mt-5 border-t border-line pt-5"><div className="eyebrow">Other references</div><h3 className="mt-1 text-sm font-black">Social media &amp; reference links</h3><p className="mt-1 text-xs text-muted">Optional links shown on your public shop profile so customers can check your work.</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><EditableField label="Facebook" value={facebook} onChange={setFacebook} placeholder="https://facebook.com/yourshop" /><EditableField label="Instagram" value={instagram} onChange={setInstagram} placeholder="https://instagram.com/yourshop" /><EditableField label="TikTok" value={tiktok} onChange={setTiktok} placeholder="https://tiktok.com/@yourshop" /><EditableField label="Website / Other link" value={website} onChange={setWebsite} placeholder="https://yourshop.com" /></div></div><button className="btn-primary mt-5" onClick={saveProfile}>Save profile <Check size={15} /></button></div><div className="space-y-5"><div className="surface p-5"><div className="eyebrow">Photos</div><h2 className="mt-2 text-xl font-black">Show the real place</h2><div className="mt-4 grid grid-cols-2 gap-3">{shopPhotos.filter((photo) => photo.shop_id === shopId).map((photo) => <ShopVisual key={photo.photo_id} name={photo.caption ?? 'Photo'} photoUrl={photo.photo_url} />)}</div><button className="btn-secondary mt-4 w-full" onClick={() => onToast('Photo upload is ready for your next image.')}>Add photo</button></div><div className="surface p-5"><div className="flex items-center justify-between gap-2"><div className="eyebrow">Services and prices</div><span className="chip">{shopServices.length} services</span></div><div className="mt-3 flex flex-wrap gap-2">{shop ? getShopCardData(shop).tags.map((tag) => <span key={tag} className="chip">{tag}</span>) : null}</div><div className="mt-4 space-y-2.5">{shopServices.map((service) => <div key={service.service_id} className="flex items-center gap-2 rounded-xl bg-canvas p-2"><input aria-label="Service name" className="field min-h-9 flex-1 py-1.5 text-sm font-bold" value={service.service_name} onChange={(event) => setShopServices((current) => current.map((item) => item.service_id === service.service_id ? { ...item, service_name: event.target.value } : item))} /><label className="relative flex w-28 shrink-0 items-center"><span className="pointer-events-none absolute left-2.5 text-xs font-bold text-muted">₱</span><input aria-label={`${service.service_name} price`} type="number" min={0} className="field min-h-9 py-1.5 pl-6 text-right text-sm font-black" value={service.price} onChange={(event) => setShopServices((current) => current.map((item) => item.service_id === service.service_id ? { ...item, price: Number(event.target.value) } : item))} /></label><button type="button" onClick={() => handleRemoveService(service.service_id)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-white hover:text-[#8e4437]" aria-label={`Remove ${service.service_name}`} title="Remove service"><X size={15} /></button></div>)}</div><button type="button" className="btn-primary mt-4 w-full" onClick={saveServices}>Save services &amp; prices <Check size={15} /></button><div className="mt-4 border-t border-line pt-4"><div className="eyebrow">Add a service</div><div className="mt-2 flex flex-wrap items-center gap-2"><input aria-label="New service name" className="field min-h-9 min-w-[140px] flex-1 py-1.5 text-sm" placeholder="e.g. Fade &amp; Wash" value={newServiceName} onChange={(event) => setNewServiceName(event.target.value)} /><label className="relative flex w-24 shrink-0 items-center"><span className="pointer-events-none absolute left-2.5 text-xs font-bold text-muted">₱</span><input aria-label="New service price" type="number" min={0} className="field min-h-9 py-1.5 pl-6 text-right text-sm font-bold" value={newServicePrice} onChange={(event) => setNewServicePrice(event.target.value)} /></label><button type="button" className="btn-secondary min-h-9 px-3 text-xs" onClick={handleAddService}><Plus size={14} />Add</button></div></div></div><div className="surface p-5"><div className="flex items-center justify-between gap-2"><div className="eyebrow">Barbers</div><span className="chip">{shopBarbers.length} barbers</span></div><div className="mt-3 space-y-2">{shopBarbers.map((barber) => <div key={barber.barber_id} className="flex items-center justify-between rounded-xl bg-canvas px-3 py-2 text-sm"><span className="font-bold">{barber.barber_name}</span><button type="button" onClick={() => handleRemoveBarber(barber.barber_id)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-white hover:text-[#8e4437]" aria-label={`Remove ${barber.barber_name}`}><X size={14} /></button></div>)}</div><div className="mt-3 flex gap-2"><input aria-label="New barber name" className="field min-h-9 flex-1 py-1.5 text-sm" placeholder="Add barber name" value={newBarberName} onChange={(event) => setNewBarberName(event.target.value)} /><button type="button" className="btn-secondary min-h-9 px-3 text-xs" onClick={handleAddBarber}><Plus size={14} />Add</button></div></div><div className="surface p-5"><div className="eyebrow">Shop hours</div><div className="mt-3 space-y-2">{hoursList.map((entry) => <div key={entry.shop_hours_id} className="flex items-center justify-between gap-2 text-xs"><span className="w-12 font-bold text-muted">{entry.day_of_week.slice(0, 3)}</span><input type="time" aria-label={`${entry.day_of_week} open time`} className="field min-h-8 flex-1 py-1 text-xs" value={entry.open_time} onChange={(e) => setHoursList((cur) => cur.map((h) => h.shop_hours_id === entry.shop_hours_id ? { ...h, open_time: e.target.value } : h))} /><span className="text-muted">–</span><input type="time" aria-label={`${entry.day_of_week} close time`} className="field min-h-8 flex-1 py-1 text-xs" value={entry.close_time} onChange={(e) => setHoursList((cur) => cur.map((h) => h.shop_hours_id === entry.shop_hours_id ? { ...h, close_time: e.target.value } : h))} /></div>)}</div><button type="button" className="btn-secondary mt-4 w-full" onClick={saveHours}>Save hours <Check size={14} /></button></div></div></div></div>;
}
function EditableField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }): JSX.Element { return <label className="block text-sm font-bold">{label}<input className="field mt-2" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} /></label>; }

function OwnerCalendarView({ onToast, ownerAccountId }: { onToast: (message: string) => void; ownerAccountId: string | null }): JSX.Element { const shopId = getOwnerShop(ownerAccountId)?.shop_id ?? 'shop-jared'; const [date, setDate] = useState('2026-10-12'); const [version, setVersion] = useState(0); void version; const schedule = getShopSchedule(shopId, date); const requests = reservations.filter((item) => item.shop_id === shopId && item.cancellation_status === 'Requested'); return <div className="space-y-7 fade-in"><PageTitle eyebrow="Schedule" title="Calendar dashboard" description="Day view by barber with online and walk-in reservations visually distinct." action={<div className="flex gap-2"><button className="btn-secondary" onClick={() => setDate('2026-10-12')}>Day view</button><button className="btn-secondary" onClick={() => onToast('Week view uses the same schedule records.')}>Week view</button></div>} /><div className="surface p-4"><label className="eyebrow" htmlFor="calendar-date">Schedule date</label><input id="calendar-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className="field mt-2 max-w-xs" /></div><div className="surface overflow-hidden"><div className="flex items-center justify-between border-b border-line p-5"><div><div className="eyebrow">{date}</div><h2 className="mt-2 text-xl font-black">All barber schedule</h2></div><span className="chip">{schedule.length} records</span></div><div className="divide-y divide-line">{schedule.length ? schedule.map((booking) => <BookingRow key={booking.reservation_id} booking={booking} owner onComplete={() => { completeReservation(booking.reservation_id); bumpBookingsUnread(); setVersion((value) => value + 1); onToast('Reservation marked as completed.'); }} onNoShow={() => { flagNoShow(booking.reservation_id); setVersion((value) => value + 1); onToast('Reservation flagged as no-show.'); }} />) : <div className="p-8"><EmptyState title="No reservations for this day" description="Walk-ins and online reservations will share this same slot logic." /></div>}</div></div><div className="surface p-5"><div className="flex items-center justify-between"><div><div className="eyebrow">Cancellation requests</div><h2 className="mt-2 text-xl font-black">Cancellation requests</h2></div><span className="chip">{requests.length} open</span></div><div className="mt-4 space-y-2">{requests.length ? requests.map((booking) => <BookingRow key={booking.reservation_id} booking={booking} owner onApprove={() => { resolveCancellation(booking.reservation_id, 'Approved'); bumpBookingsUnread(); setVersion((value) => value + 1); onToast('Cancellation approved; slot released.'); }} onDecline={() => { resolveCancellation(booking.reservation_id, 'Declined'); bumpBookingsUnread(); setVersion((value) => value + 1); onToast('Cancellation declined.'); }} />) : <p className="py-4 text-sm text-muted">No open requests.</p>}</div></div></div>; }

function OwnerHistoryView({ ownerAccountId }: { ownerAccountId: string | null }): JSX.Element { const shopId = getOwnerShop(ownerAccountId)?.shop_id ?? 'shop-jared'; const [query, setQuery] = useState(''); const results = reservations.filter((reservation) => { if (reservation.shop_id !== shopId) return false; const person = customers.find((customer) => customer.customer_id === reservation.customer_id); return !query || `${person?.customer_name ?? ''} ${person?.account_id ?? ''}`.toLowerCase().includes(query.toLowerCase()); }); return <div className="space-y-7 fade-in"><PageTitle eyebrow="Service history" title="Customer history" description="Search by customer name or account email to see past service records." /><div className="surface p-4"><label className="relative block max-w-xl"><Search className="absolute left-3 top-3.5 text-muted" size={17} /><input className="field pl-10" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search Juan Dela Cruz or email" /></label></div><div className="surface overflow-hidden"><div className="divide-y divide-line">{results.slice(0, 16).map((booking) => <BookingRow key={booking.reservation_id} booking={booking} owner />)}</div></div></div>; }

function OwnerWalkinsView({ onToast, ownerAccountId }: { onToast: (message: string) => void; ownerAccountId: string | null }): JSX.Element { const shopId = getOwnerShop(ownerAccountId)?.shop_id ?? 'shop-jared'; const shopBarbers = barbers.filter((item) => item.shop_id === shopId); const shopServices = services.filter((item) => item.shop_id === shopId); const [barberId, setBarberId] = useState(shopBarbers[0]?.barber_id ?? ''); const [serviceId, setServiceId] = useState(shopServices[0]?.service_id ?? ''); const [time, setTime] = useState('10:00'); const [version, setVersion] = useState(0); void version; const queue = reservations.filter((reservation) => reservation.shop_id === shopId && reservation.booking_type === 'walk-in'); function submit(event: FormEvent): void { event.preventDefault(); try { addWalkIn('cus-walkin', shopId, barberId, serviceId, '2026-10-12', time); setVersion((value) => value + 1); onToast('Walk-in saved and slot blocked.'); } catch (error) { onToast(error instanceof Error ? error.message : 'Walk-in could not be saved.'); } } return <div className="space-y-7 fade-in"><PageTitle eyebrow="Walk-ins & no-shows" title="Walk-in queue" description="Walk-ins write to the same reservation records and block the same barber/date/time slot logic." action={<span className="chip">{queue.length} walk-in records</span>} /><div className="grid gap-5 lg:grid-cols-[.8fr_1.2fr]"><form className="surface p-5" onSubmit={submit}><div className="eyebrow">New entry</div><h2 className="mt-2 text-xl font-black">Record a walk-in</h2><label className="mt-4 block text-sm font-bold">Barber<select className="field mt-2" value={barberId} onChange={(event) => setBarberId(event.target.value)}>{shopBarbers.map((barber) => <option key={barber.barber_id} value={barber.barber_id}>{barber.barber_name}</option>)}</select></label><label className="mt-4 block text-sm font-bold">Service<select className="field mt-2" value={serviceId} onChange={(event) => setServiceId(event.target.value)}>{shopServices.map((service) => <option key={service.service_id} value={service.service_id}>{service.service_name}</option>)}</select></label><label className="mt-4 block text-sm font-bold">Time<select className="field mt-2" value={time} onChange={(event) => setTime(event.target.value)}>{['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'].map((slot) => <option key={slot}>{slot}</option>)}</select></label><p className="mt-4 text-xs leading-5 text-muted">Walk-in customer is recorded as Walk-in Guest.</p><button className="btn-primary mt-4 w-full" type="submit">Save walk-in <Plus size={16} /></button></form><div className="surface overflow-hidden"><div className="border-b border-line p-5"><div className="eyebrow">Reservation queue</div><h2 className="mt-2 text-xl font-black">Walk-in records</h2></div><div className="divide-y divide-line">{queue.slice(0, 8).map((booking) => <BookingRow key={booking.reservation_id} booking={booking} owner onNoShow={() => { flagNoShow(booking.reservation_id); setVersion((value) => value + 1); onToast('Walk-in flagged as no-show.'); }} />)}</div></div></div></div>; }

function ReportsView({ ownerAccountId }: { ownerAccountId: string | null }): JSX.Element { const shopId = getOwnerShop(ownerAccountId)?.shop_id ?? 'shop-jared'; const [period, setPeriod] = useState<ReportPeriod>('daily'); const report = getReport(shopId, period); const max = Math.max(...report.dailyCounts.map((item) => item.count), 1); return <div className="space-y-7 fade-in"><PageTitle eyebrow="Reports" title="Reports" description="Daily and monthly summaries generated from reservation records—bookings per period, peak hours and services booked." action={<div className="flex gap-2"><button className={period === 'daily' ? 'btn-primary' : 'btn-secondary'} onClick={() => setPeriod('daily')}>Daily</button><button className={period === 'monthly' ? 'btn-primary' : 'btn-secondary'} onClick={() => setPeriod('monthly')}>Monthly</button></div>} /><div className="grid gap-4 sm:grid-cols-3"><MetricCard label="Bookings" value={String(report.bookings)} meta={`${period} view`} icon={<CalendarDays size={18} />} /><MetricCard label="Completed" value={String(report.completed)} meta="Finished services" icon={<Check size={18} />} /><MetricCard label="Recorded value" value={`₱${report.revenue.toLocaleString()}`} meta="Completed only" icon={<BarChart3 size={18} />} /></div><div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]"><div className="surface p-5"><div className="eyebrow">Bookings per {period === 'daily' ? 'hour' : 'day'}</div><div className="mt-6 flex h-56 items-end gap-2 border-b border-l border-line px-2 pb-0">{report.dailyCounts.map((item) => <div key={item.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2"><div className="w-full rounded-t-lg bg-accent/80" style={{ height: `${Math.max((item.count / max) * 82, item.count ? 12 : 3)}%` }} title={`${item.count} bookings`} /><span className="text-[10px] text-muted">{item.label}</span></div>)}</div></div><div className="surface p-5"><div className="eyebrow">Services booked</div><h2 className="mt-2 text-xl font-black">What customers choose</h2><div className="mt-5 space-y-3">{report.serviceCounts.map((item) => <div key={item.name}><div className="flex justify-between text-sm"><span className="font-bold">{item.name}</span><span className="text-muted">{item.count}</span></div><div className="mt-2 h-2 rounded-full bg-canvas"><div className="h-2 rounded-full bg-accent" style={{ width: `${Math.min(item.count / Math.max(report.bookings, 1) * 100, 100)}%` }} /></div></div>)}<div className="mt-5 rounded-xl bg-canvas p-3 text-sm"><span className="text-muted">Peak hour</span><span className="ml-2 font-black">{report.peakHour}</span></div></div></div></div></div>; }

function AdminView({ onToast }: { onToast: (message: string) => void }): JSX.Element { const [version, setVersion] = useState(0); void version; const pending = listPendingShops(); return <div className="space-y-7 fade-in"><PageTitle eyebrow="Platform admin" title="Verification queue" description="Approve Talisay City shops to set the verified pin and publish them. Rejected/out-of-city shops stay private." action={<Link href="/admin/tags" className="btn-secondary"><Tag size={15} />Manage tags</Link>} /><div className="grid gap-4 sm:grid-cols-3"><MetricCard label="Pending shops" value={String(pending.length)} meta="Need a decision" icon={<Clock3 size={18} />} /><MetricCard label="Public shops" value={String(shops.filter((shop) => shop.verified_pin).length)} meta="Verified pin active" icon={<ShieldCheck size={18} />} /><MetricCard label="Accounts" value={String(customers.length)} meta="Customer records" icon={<Users size={18} />} /></div><div className="surface overflow-hidden"><div className="divide-y divide-line">{pending.length ? pending.map((shop) => <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between" key={shop.shop_id}><div><div className="flex items-center gap-2"><h3 className="font-black">{shop.shop_name}</h3><StatusPill tone="accent">Pending</StatusPill></div><div className="mt-1 text-sm text-muted">{shop.barangay} · {shop.address}</div><div className="mt-1 text-xs text-muted">Landmark: {shop.landmark ?? 'Not provided'}</div></div><div className="flex gap-2"><button className="btn-primary" onClick={() => { setVerification(shop.shop_id, 'Verified'); setVersion((value) => value + 1); onToast(`${shop.shop_name} approved and now public.`); }}>Approve</button><button className="btn-secondary" onClick={() => { setVerification(shop.shop_id, 'Rejected'); setVersion((value) => value + 1); onToast(`${shop.shop_name} rejected.`); }}>Reject</button></div></div>) : <div className="p-7"><EmptyState title="Queue is clear" description="All submitted shops have a verification decision." /></div>}</div></div><div className="surface overflow-hidden"><div className="border-b border-line p-5"><div className="eyebrow">Account</div><h2 className="mt-2 text-xl font-black">Account records</h2></div><div className="divide-y divide-line">{customers.slice(0, 8).map((customer) => <div className="flex items-center justify-between gap-3 p-4" key={customer.customer_id}><div><div className="font-bold">{customer.customer_name}</div><div className="text-xs text-muted">{customer.account_id} · {customer.gender ?? 'Gender not provided'}</div></div><span className="chip">Customer</span></div>)}</div></div></div>; }

function AdminTagsView({ onToast }: { onToast: (message: string) => void }): JSX.Element { const [newTag, setNewTag] = useState(''); const [version, setVersion] = useState(0); void version; return <div className="space-y-7 fade-in"><PageTitle eyebrow="Tag management" title="Master tag list" description="Tags support service discovery and clientele context. Gender remains optional and never blocks a booking." action={<Link href="/admin" className="btn-secondary">Back to verification</Link>} /><div className="surface p-5"><div className="flex flex-col gap-3 sm:flex-row"><label className="flex-1"><span className="eyebrow">Add service tag</span><input className="field mt-2" value={newTag} onChange={(event) => setNewTag(event.target.value)} placeholder="e.g. Scalp Treatment" /></label><button className="btn-primary self-end" onClick={() => { if (newTag.trim()) { tags.push({ tag_id: `tag-new-${tags.length + 1}`, tag_name: newTag.trim(), tag_type: 'service' }); setNewTag(''); setVersion((value) => value + 1); onToast('Tag list updated.'); } }}>Add tag <Plus size={15} /></button></div></div><div className="grid gap-5 md:grid-cols-2"><TagGroup title="Service tags" items={tags.filter((tag) => tag.tag_type === 'service')} /><TagGroup title="Clientele tags" items={tags.filter((tag) => tag.tag_type === 'clientele')} /></div></div>; }
function TagGroup({ title, items }: { title: string; items: typeof tags }): JSX.Element { return <div className="surface p-5"><div className="eyebrow">Tag library</div><h2 className="mt-2 text-xl font-black">{title}</h2><div className="mt-4 flex flex-wrap gap-2">{items.map((tag) => <span key={tag.tag_id} className="chip">{tag.tag_name}</span>)}</div></div>; }

function roleHome(role: AccountRole): string { return role === 'Owner' ? '/owner' : role === 'Admin' ? '/admin' : '/'; }

function AuthView({ mode, onRole, onToast }: { mode: 'login' | 'signup'; onRole: (role: Role) => void; onToast: (message: string) => void }): JSX.Element {
  const router = useRouter();
  const [signupRole, setSignupRole] = useState<'Customer' | 'Owner'>('Customer');
  const [name, setName] = useState('');
  const [shopName, setShopName] = useState('');
  const [barangay, setBarangay] = useState(barangays[1] ?? 'Barangay Zone 1');
  const [email, setEmail] = useState(mode === 'login' ? 'juan.delacruz@example.com' : '');
  const [password, setPassword] = useState(mode === 'login' ? 'barbersync' : '');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [gender, setGender] = useState('');
  const [loginRole, setLoginRole] = useState<AccountRole>('Customer');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function fillQuickAccount(nextRole: AccountRole, nextEmail: string): void {
    setLoginRole(nextRole);
    setEmail(nextEmail);
    setPassword('barbersync');
    setError('');
    setNotice(`${nextRole} preconfigured credentials loaded.`);
  }

  function submit(event: FormEvent): void {
    event.preventDefault();
    setError('');
    setNotice('');
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) { setError('Enter a valid email address.'); return; }
    if (password.length < 4) { setError('Password must be at least 4 characters in this system.'); return; }
    if (mode === 'signup') {
      if (signupRole === 'Customer' && name.trim().length < 2) { setError('Enter your full name so the shop can identify your reservation.'); return; }
      if (signupRole === 'Owner' && shopName.trim().length < 2) { setError('Enter your barbershop name.'); return; }
      if (password.length < 6) { setError('Create a password with at least 6 characters.'); return; }
      if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
      if (accounts.some((account) => account.email.toLowerCase() === normalizedEmail)) { setError('An account with this email already exists. Try signing in instead.'); return; }
    }
    setLoading(true);
    window.setTimeout(() => {
      try {
        if (mode === 'signup') {
          if (signupRole === 'Owner') {
            const { account } = registerOwner(shopName.trim(), barangay, normalizedEmail, password);
            window.localStorage.setItem('barbersync-account', account.account_id);
            window.localStorage.setItem('barbersync-role', 'Owner');
            window.localStorage.setItem('barbersync-email', account.email);
            onRole('Owner');
            setNotice('Barbershop account created. Your shop is pending verification.');
            onToast('Welcome to BarberSync. Set your shop location pin next.');
            router.push('/owner/shop');
          } else {
            const customer = registerCustomer(name.trim(), normalizedEmail, password, gender || null);
            const account = accounts.find((candidate) => candidate.account_id === customer.account_id);
            if (!account) throw new Error('The account could not be created.');
            window.localStorage.setItem('barbersync-account', account.account_id);
            window.localStorage.setItem('barbersync-role', 'Customer');
            window.localStorage.setItem('barbersync-email', account.email);
            window.localStorage.setItem('barbersync-customer-id', customer.customer_id);
            window.localStorage.setItem('barbersync-customer-name', customer.customer_name);
            onRole('Customer');
            setNotice('Account created. Your Customer session is ready.');
            onToast('Welcome to BarberSync.');
            router.push('/profile');
          }
        } else {
          const account = login(normalizedEmail, password, loginRole);
          if (!account) throw new Error('We could not match those credentials to the selected role.');
          window.localStorage.setItem('barbersync-account', account.account_id);
          window.localStorage.setItem('barbersync-role', account.role);
          window.localStorage.setItem('barbersync-email', account.email);
          const signedCustomer = customers.find((customer) => customer.account_id === account.account_id);
          if (signedCustomer) { window.localStorage.setItem('barbersync-customer-id', signedCustomer.customer_id); window.localStorage.setItem('barbersync-customer-name', signedCustomer.customer_name); }
          onRole(account.role);
          setNotice(`Signed in as ${account.role}.`);
          onToast(`Signed in as ${account.role}.`);
          router.push(roleHome(account.role));
        }
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Authentication failed. Please try again.');
      } finally { setLoading(false); }
    }, 450);
  }

  const accessAccounts: Array<{ role: AccountRole; email: string; label: string }> = [
    { role: 'Customer', email: 'juan.delacruz@example.com', label: 'Customer account' },
    { role: 'Owner', email: 'owner@barbersync.local', label: 'Owner account' },
    { role: 'Admin', email: 'admin@barbersync.local', label: 'Admin account' },
  ];
  return <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[.9fr_1.1fr]"><div className="rounded-3xl border border-line bg-white p-7 text-ink shadow-soft transition-colors duration-200 dark:bg-ink dark:text-white sm:p-10"><Wordmark /><div className="mt-16 max-w-sm"><div className="eyebrow text-accent dark:text-[#f7b7a2]">{mode === 'login' ? 'Secure sign-in' : signupRole === 'Owner' ? 'New Barbershop account' : 'New Customer account'}</div><h1 className="mt-4 text-4xl font-black leading-tight">{mode === 'login' ? 'Book the hour that works for you.' : signupRole === 'Owner' ? 'Put your Talisay shop on the map.' : 'Keep your Talisay bookings in one place.'}</h1><p className="mt-4 text-sm leading-7 text-muted dark:text-white/70">{mode === 'login' ? 'Sign in to reserve, manage cancellations, receive recommendations and post reviews.' : signupRole === 'Owner' ? 'Create a Barbershop Owner account to register your shop, pin your location and manage bookings.' : 'Create your Customer account. Your profile, preferences and reservations are saved for this session.'}</p><div className="mt-8 space-y-3 text-xs text-muted dark:text-white/70"><div className="flex items-center gap-2"><Check size={15} className="text-mint-ink dark:text-[#a6e5c7]" />Validated form fields</div><div className="flex items-center gap-2"><Check size={15} className="text-mint-ink dark:text-[#a6e5c7]" />Persisted local session</div><div className="flex items-center gap-2"><Check size={15} className="text-mint-ink dark:text-[#a6e5c7]" />Role-aware workspace access</div></div></div></div><form className="surface p-6 sm:p-8" onSubmit={submit} noValidate><PageTitle eyebrow={mode === 'login' ? 'Login' : 'Sign up'} title={mode === 'login' ? 'Welcome back' : signupRole === 'Owner' ? 'Create a Barbershop account' : 'Create a Customer account'} description={mode === 'login' ? 'Use a preconfigured account below or enter your credentials.' : signupRole === 'Owner' ? 'Register your Talisay City barbershop. New listings start as Pending until verified.' : 'Your name is required. Gender is optional and only helps with recommendations.'} />{mode === 'signup' ? <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-canvas p-1"><button type="button" onClick={() => { setSignupRole('Customer'); setError(''); }} className={`min-h-10 rounded-lg px-3 text-xs font-bold transition ${signupRole === 'Customer' ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>Customer account</button><button type="button" onClick={() => { setSignupRole('Owner'); setError(''); }} className={`min-h-10 rounded-lg px-3 text-xs font-bold transition ${signupRole === 'Owner' ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>Barbershop account</button></div> : null}{error ? <div className="mt-5 rounded-xl border border-[#f1c8bf] bg-[#fff7f4] p-3 text-sm font-semibold leading-6 text-[#8e4437]" role="alert">{error}</div> : null}{notice ? <div className="mt-5 rounded-xl border border-[#b9dfc9] bg-mint p-3 text-sm font-semibold leading-6 text-mint-ink" role="status">{notice}</div> : null}{mode === 'login' ? <label className="mt-6 block text-sm font-bold">Sign in as<select className="field mt-2" value={loginRole} onChange={(event) => setLoginRole(event.target.value as AccountRole)}><option>Customer</option><option>Owner</option><option>Admin</option></select></label> : signupRole === 'Owner' ? <><label className="mt-6 block text-sm font-bold">Barbershop name<input required className="field mt-2" value={shopName} onChange={(event) => setShopName(event.target.value)} placeholder="e.g. Talisay Classic Cuts" /></label><label className="mt-4 block text-sm font-bold">Barangay (Talisay City)<select className="field mt-2" value={barangay} onChange={(event) => setBarangay(event.target.value)}>{barangays.filter((item) => item !== 'All barangays').map((item) => <option key={item}>{item}</option>)}</select></label></> : <label className="mt-6 block text-sm font-bold">Full name<input required autoComplete="name" className="field mt-2" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Juan Dela Cruz" /></label>}<label className="mt-4 block text-sm font-bold">Email<input required autoComplete="email" type="email" className="field mt-2" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label><label className="mt-4 block text-sm font-bold">Password<div className="relative mt-2"><input required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} type={showPassword ? 'text' : 'password'} className="field pr-11" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" /><button type="button" className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>{mode === 'signup' ? <><label className="mt-4 block text-sm font-bold">Confirm password<div className="relative mt-2"><input required autoComplete="new-password" type={showConfirm ? 'text' : 'password'} className="field pr-11" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Repeat your password" /><button type="button" className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink" onClick={() => setShowConfirm((value) => !value)} aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}>{showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>{signupRole === 'Customer' ? <label className="mt-4 block text-sm font-bold">Gender <span className="font-normal text-muted">(optional)</span><select className="field mt-2" value={gender} onChange={(event) => setGender(event.target.value)}><option value="">Prefer not to say</option><option>Men</option><option>Women</option><option>Unisex</option></select></label> : null}</> : null}<button className="btn-primary mt-6 w-full" type="submit" disabled={loading}>{loading ? <><LoaderCircle size={16} className="animate-spin" />Checking your session…</> : <>{mode === 'login' ? 'Sign in' : signupRole === 'Owner' ? 'Create barbershop account' : 'Create account'} <ArrowRight size={15} /></>}</button>{mode === 'login' ? <div className="mt-5 rounded-xl bg-canvas p-4"><div className="flex items-center gap-2 text-xs font-bold"><LockKeyhole size={14} className="text-accent" />Quick access accounts</div><div className="mt-3 grid gap-2 sm:grid-cols-3">{accessAccounts.map((account) => <button key={account.role} type="button" className="rounded-lg border border-line bg-white px-2 py-2 text-left text-xs font-semibold transition hover:border-accent hover:text-accent" onClick={() => fillQuickAccount(account.role, account.email)}><div>{account.label}</div><div className="mt-1 truncate text-[10px] font-normal text-muted">{account.email}</div></button>)}</div><p className="mt-3 text-[11px] leading-5 text-muted">Use any non-empty password. Access is kept within this browser session.</p></div> : <div className="mt-5 rounded-xl bg-canvas p-3 text-xs leading-5 text-muted">Already have an account? <Link href="/login" className="font-bold text-accent hover:underline">Sign in here</Link></div>}<div className="mt-5 flex items-center justify-between border-t border-line pt-5 text-xs text-muted"><span>{mode === 'login' ? 'New to BarberSync?' : 'Already registered?'}</span><Link href={mode === 'login' ? '/signup' : '/login'} className="font-bold text-accent hover:underline">{mode === 'login' ? 'Create an account' : 'Go to login'}</Link></div></form></div>;
}

function ProfileView({ onToast, customerId }: { onToast: (message: string) => void; customerId: string }): JSX.Element { const customer = customers.find((item) => item.customer_id === customerId); const [name, setName] = useState(customer?.customer_name ?? ''); const [gender, setGender] = useState(customer?.gender ?? ''); const [preferences, setPreferences] = useState<string[]>(['Haircut', 'Hair Care']); const [photo, setPhoto] = useState<string | null>(null); useEffect(() => { setPhoto(window.localStorage.getItem(`barbersync-profile-photo-${customerId}`)); }, [customerId]); function updatePhoto(image: string | null): void { setPhoto(image); if (image) window.localStorage.setItem(`barbersync-profile-photo-${customerId}`, image); else window.localStorage.removeItem(`barbersync-profile-photo-${customerId}`); onToast(image ? 'Profile picture updated.' : 'Profile picture removed.'); } function save(event: FormEvent): void { event.preventDefault(); updateCustomerProfile(customerId, name, gender || null, preferences); onToast('Profile and preferences saved.'); } return <div className="mx-auto max-w-3xl space-y-7 fade-in"><PageTitle eyebrow="Account" title="Customer profile" description="Your name is required. Gender and preferred services only inform recommendations." /><form className="surface p-5 sm:p-7" onSubmit={save}><ProfilePhotoPicker label="Profile picture" name={name || 'Customer'} image={photo} onChange={updatePhoto} /><label className="mt-5 block text-sm font-bold">Customer name<input className="field mt-2" required value={name} onChange={(event) => setName(event.target.value)} /></label><label className="mt-4 block text-sm font-bold">Gender <span className="font-normal text-muted">(optional)</span><select className="field mt-2" value={gender} onChange={(event) => setGender(event.target.value)}><option value="">Prefer not to say</option><option>Men</option><option>Women</option></select></label><fieldset className="mt-5"><legend className="text-sm font-bold">Preferred services <span className="font-normal text-muted">(optional)</span></legend><div className="mt-3 grid gap-2 sm:grid-cols-2">{['Haircut', 'Hair Care', 'Rebonding', 'Beard Trim', 'Head Massage'].map((item) => <label key={item} className="flex min-h-11 items-center gap-3 rounded-xl border border-line px-3 text-sm font-semibold"><input type="checkbox" checked={preferences.includes(item)} onChange={() => setPreferences((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item])} />{item}</label>)}</div></fieldset><button className="btn-primary mt-6" type="submit">Save preferences <Check size={15} /></button></form><div className="rounded-2xl border border-line bg-white p-5 text-sm leading-6 text-muted"><b className="text-ink">Privacy boundary:</b> BarberSync uses this information only for rule-based recommendations. Gender never restricts or blocks a booking.</div></div>; }

type InfoPageKind = 'about' | 'contact' | 'help' | 'privacy' | 'terms' | 'cookies';

const INFO_PAGES: Record<InfoPageKind, { eyebrow: string; title: string; description: string; sections: Array<[string, string]> }> = {
  about: { eyebrow: 'About BarberSync', title: 'A calmer way to book locally.', description: 'BarberSync helps Talisay City customers find trusted shops, choose a time and keep every reservation in one place.', sections: [['Built for Talisay City', 'Browse verified barbershops by barangay, service and local reputation. Every public listing is designed to make the next decision feel simple.'], ['For customers and owners', 'Customers get clear availability and reservation history. Owners get one workspace for schedules, walk-ins, reviews and reports.'], ['Our promise', 'Clear information, respectful service and practical tools for the local barbering community.'] ] },
  contact: { eyebrow: 'Contact', title: 'Need a hand?', description: 'Find the right place to ask about your account, reservation or shop listing.', sections: [['Customer support', 'For a reservation question, start with My Bookings or your shop profile so the relevant details are close at hand.'], ['Shop support', 'Owners can use the Shop Profile and Reports workspaces to keep listings, hours and services current.'], ['Platform feedback', 'For partnership, verification or product feedback, contact the BarberSync platform team through your organization’s support channel.'] ] },
  help: { eyebrow: 'Help center', title: 'Everything you need to get moving.', description: 'A quick guide to the most common BarberSync actions.', sections: [['Find a shop', 'Open Browse shops, filter by barangay or service, then select a verified listing to view hours, barbers, reviews and prices.'], ['Book a service', 'Choose a service, barber, date and available 60-minute slot. A confirmation reference appears once the reservation is saved.'], ['Manage a reservation', 'Open My Bookings to review upcoming visits or request a cancellation. Owners can approve or decline requests from their schedule.'], ['For owners', 'Use the owner workspace to manage shop details, schedules, walk-ins, reports and verification status.'] ] },
  privacy: { eyebrow: 'Privacy', title: 'Privacy policy', description: 'How BarberSync handles account, reservation and preference information.', sections: [['Information we use', 'BarberSync uses the details you provide—such as your name, email, preferences, reservations and reviews—to operate the service and personalize discovery.'], ['Local session storage', 'Your current workspace and sign-in state can be retained in this browser to make the experience feel continuous. Clear browser site data to remove it from this device.'], ['Your choices', 'Gender and service preferences are optional. You can update your profile, request cancellation of a reservation or contact the platform team about your account.'], ['No surprise channels', 'BarberSync does not send marketing messages, SMS alerts or email campaigns from this interface. Payments are handled on-premise by the shop.'] ] },
  terms: { eyebrow: 'Legal', title: 'Terms and conditions', description: 'The ground rules for using the BarberSync directory and reservation tools.', sections: [['Using BarberSync', 'Use accurate account details, keep your sign-in information private and use the service for genuine shop discovery and reservations.'], ['Reservations', 'A reservation holds a selected 60-minute slot. Shop availability can change, and customers should contact the shop directly if plans change close to the appointment.'], ['Cancellations and no-shows', 'Customers may request a cancellation from My Bookings. Owners may approve or decline requests and may record no-shows for operational history.'], ['Listings and reviews', 'Shop information and reviews should be accurate, respectful and relevant to the visit. Platform administrators may review or remove content that does not meet those standards.'], ['Updates', 'BarberSync may update these terms as the product evolves. The current version is always available from the footer.'] ] },
  cookies: { eyebrow: 'Legal', title: 'Cookie policy', description: 'How BarberSync uses browser cookies and local storage to keep your session working smoothly.', sections: [['Essential storage', 'BarberSync stores your active workspace role, sign-in session, theme preference (light/dark), and policy consent in local browser storage so the app remembers your choices.'], ['Saved shops & preferences', 'Bookmarked shops and uploaded profile photos are saved locally on your device. No third-party advertising or cross-site tracking cookies are used.'], ['Location & maps', 'If you use "Near me" or set a shop pin, coordinates are only used in your browser to compute distance or display OpenStreetMap tiles.'], ['Managing cookies & storage', 'You can clear your browser site data or cookies at any time to reset your saved session, theme, and consent preferences.'] ] },
};

function InfoPage({ kind }: { kind: InfoPageKind }): JSX.Element {
  const page = INFO_PAGES[kind];
  return <div className="mx-auto max-w-4xl space-y-7 fade-in"><PageTitle eyebrow={page.eyebrow} title={page.title} description={page.description} action={<Link href="/" className="btn-secondary">Back to home <ArrowRight size={15} /></Link>} /><div className="grid gap-4 sm:grid-cols-2">{page.sections.map(([title, body]) => <article key={title} className="surface interactive-card p-5 sm:p-6"><h2 className="text-lg font-black">{title}</h2><p className="mt-3 text-sm leading-7 text-muted">{body}</p></article>)}</div><div className="rounded-2xl border border-line bg-canvas p-5 text-sm leading-6 text-muted">BarberSync · Talisay City, Negros Occidental · Last updated October 8, 2026</div></div>;
}

function PolicyConsentModal({ onAccept }: { onAccept: (choice: 'all' | 'essential') => void }): JSX.Element {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="policy-modal-title">
      <div className="surface w-full max-w-lg p-6 sm:p-7">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-accent">
          <ShieldCheck size={15} />
          Before you continue
        </div>
        <h2 id="policy-modal-title" className="mt-2 text-2xl font-black tracking-tight">Privacy, Terms &amp; Cookies</h2>
        <p className="mt-3 text-sm leading-6 text-muted">
          BarberSync uses essential browser storage and cookies to keep your sign-in session, theme preference, and saved Talisay City barbershops working smoothly. No third-party ad trackers are used.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs font-bold">
          <Link href="/privacy" className="text-accent hover:underline">Privacy policy</Link>
          <span className="text-muted">·</span>
          <Link href="/terms" className="text-accent hover:underline">Terms &amp; conditions</Link>
          <span className="text-muted">·</span>
          <Link href="/cookies" className="text-accent hover:underline">Cookie policy</Link>
        </div>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" onClick={() => onAccept('essential')}>Essential only</button>
          <button type="button" className="btn-primary" onClick={() => onAccept('all')}>Accept &amp; continue <ArrowRight size={15} /></button>
        </div>
      </div>
    </div>
  );
}

function Footer(): JSX.Element {
  const columns = [
    { title: 'Explore', links: [['Home', '/'], ['Browse shops', '/browse'], ['About BarberSync', '/about'], ['Help center', '/help']] },
    { title: 'Customers', links: [['Sign up', '/signup'], ['My Bookings', '/bookings'], ['Profile', '/profile'], ['Contact', '/contact']] },
    { title: 'Business', links: [['Owner workspace', '/owner'], ['Shop profile', '/owner/shop'], ['Calendar', '/owner/calendar'], ['Reports', '/owner/reports']] },
    { title: 'Legal', links: [['Privacy policy', '/privacy'], ['Terms & conditions', '/terms'], ['Cookie policy', '/cookies'], ['Contact', '/contact']] },
  ];
  return <footer className="mt-12 border-t border-line bg-white"><div className="mx-auto max-w-7xl px-4 py-10 lg:px-8"><div className="grid gap-10 lg:grid-cols-[1.3fr_2fr]"><div><Link href="/" aria-label="BarberSync home"><Wordmark compact /></Link><p className="mt-3 max-w-xs text-sm leading-6 text-muted">Find, book and manage barbershops in Talisay City.</p><div className="mt-5 inline-flex items-center rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-muted"><span className="mr-2 h-2 w-2 rounded-full bg-[#4da876]" />Talisay City directory</div></div><div className="grid grid-cols-2 gap-8 sm:grid-cols-4">{columns.map((column) => <div key={column.title}><h2 className="text-xs font-black uppercase tracking-[0.16em] text-ink">{column.title}</h2><nav className="mt-4 space-y-3" aria-label={`${column.title} directory`}>{column.links.map(([label, href]) => <Link key={`${label}-${href}`} href={href} className="footer-link block text-sm text-muted">{label}</Link>)}</nav></div>)}</div></div><div className="mt-10 flex flex-col gap-3 border-t border-line pt-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between"><span>© 2026 BarberSync. All rights reserved.</span><span>Reservations are paid on-premise · Built for Talisay City</span></div></div></footer>;
}

export default function AppShell({ route, shopId }: ShellProps): JSX.Element {
  const router = useRouter();
  const [role, setRole] = useState<Role>('Guest'); const [accountId, setAccountId] = useState<string | null>(null); const [offline, setOffline] = useState(false); const [toast, setToast] = useState<{ message: string; href?: string; actionLabel?: string } | null>(null); const [theme, setTheme] = useState<'light' | 'dark'>('light'); const [themeReady, setThemeReady] = useState(false); const [showConsent, setShowConsent] = useState(false); const [savedCount, setSavedCount] = useState(0); const [bookingsUnread, setBookingsUnread] = useState(0); const [dataVersion, setDataVersion] = useState(0); void dataVersion;
  useEffect(() => {
    hydrateAccountData();
    hydrateShopData();
    setDataVersion((v) => v + 1);
  }, []);
  useEffect(() => {
    const syncFavoritesCount = (): void => setSavedCount(readFavoriteShopIds().length);
    syncFavoritesCount();
    window.addEventListener(FAVORITES_EVENT, syncFavoritesCount);
    return () => window.removeEventListener(FAVORITES_EVENT, syncFavoritesCount);
  }, []);
  useEffect(() => {
    const syncBookingsUnread = (): void => setBookingsUnread(readBookingsUnreadCount());
    syncBookingsUnread();
    window.addEventListener(BOOKINGS_EVENT, syncBookingsUnread);
    return () => window.removeEventListener(BOOKINGS_EVENT, syncBookingsUnread);
  }, []);
  useEffect(() => {
    const handleToastEvent = (event: Event): void => {
      const custom = event as CustomEvent<{ message: string; href?: string; actionLabel?: string }>;
      if (!custom.detail?.message) return;
      setToast(custom.detail);
      window.setTimeout(() => setToast(null), 3500);
    };
    window.addEventListener(TOAST_EVENT, handleToastEvent);
    return () => window.removeEventListener(TOAST_EVENT, handleToastEvent);
  }, []);
  useEffect(() => {
    if (!window.localStorage.getItem('barbersync-policy-consent')) setShowConsent(true);
  }, []);
  function acceptPolicy(choice: 'all' | 'essential'): void {
    window.localStorage.setItem('barbersync-policy-consent', choice);
    setShowConsent(false);
  }
  useEffect(() => {
    const syncConnection = (): void => setOffline(!window.navigator.onLine);
    syncConnection();
    window.addEventListener('online', syncConnection);
    window.addEventListener('offline', syncConnection);
    return () => {
      window.removeEventListener('online', syncConnection);
      window.removeEventListener('offline', syncConnection);
    };
  }, []);
  useEffect(() => { const savedTheme = window.localStorage.getItem('barbersync-theme'); if (savedTheme === 'dark' || savedTheme === 'light') setTheme(savedTheme); setThemeReady(true); }, []);
  useEffect(() => { if (!themeReady) return; document.documentElement.classList.toggle('dark', theme === 'dark'); window.localStorage.setItem('barbersync-theme', theme); }, [theme, themeReady]);
  useEffect(() => { const savedRole = window.localStorage.getItem('barbersync-role') as Role | null; const savedAccount = window.localStorage.getItem('barbersync-account'); const savedEmail = window.localStorage.getItem('barbersync-email'); const savedCustomerId = window.localStorage.getItem('barbersync-customer-id'); const savedCustomerName = window.localStorage.getItem('barbersync-customer-name'); if (savedRole && ['Guest', 'Customer', 'Owner', 'Admin'].includes(savedRole)) setRole(savedRole); if (savedAccount) { if (!accounts.some((account) => account.account_id === savedAccount) && savedEmail && savedRole && savedRole !== 'Guest') accounts.push({ account_id: savedAccount, email: savedEmail, password: 'session-account-record', role: savedRole }); if (savedRole === 'Customer' && savedCustomerId && !customers.some((customer) => customer.customer_id === savedCustomerId)) customers.push({ customer_id: savedCustomerId, account_id: savedAccount, customer_name: savedCustomerName ?? 'BarberSync Customer', gender: null }); setAccountId(savedAccount); } }, []);
  function changeRole(nextRole: Role): void { setRole(nextRole); window.localStorage.setItem('barbersync-role', nextRole); setAccountId(window.localStorage.getItem('barbersync-account')); }
  function signOut(): void { window.localStorage.removeItem('barbersync-account'); window.localStorage.removeItem('barbersync-email'); window.localStorage.removeItem('barbersync-customer-id'); window.localStorage.removeItem('barbersync-customer-name'); window.localStorage.setItem('barbersync-role', 'Guest'); setAccountId(null); setRole('Guest'); router.push('/'); }
  function onToast(message: string): void { setToast({ message }); window.setTimeout(() => setToast(null), 3500); }
  const nav = navForRole(role);
  const signedInEmail = accountId ? accounts.find((account) => account.account_id === accountId)?.email : null;
  const currentCustomerId = accountId ? customers.find((customer) => customer.account_id === accountId)?.customer_id ?? 'cus-001' : 'cus-001';
  const content = route === '/' ? <HomeView role={role} offline={offline} customerId={currentCustomerId} /> : route === '/browse' ? <BrowseView offline={offline} /> : route === '/favorites' ? <FavoritesView /> : route === '/bookings' ? <BookingsView role={role} onRole={changeRole} onToast={onToast} customerId={currentCustomerId} /> : route === '/profile' ? role === 'Customer' ? <ProfileView onToast={onToast} customerId={currentCustomerId} /> : <AccessCard role="Customer" onRole={changeRole} /> : route === '/login' ? <AuthView mode="login" onRole={changeRole} onToast={onToast} /> : route === '/signup' ? <AuthView mode="signup" onRole={changeRole} onToast={onToast} /> : route === '/owner' ? role === 'Owner' ? <OwnerHome onToast={onToast} ownerAccountId={accountId} /> : <AccessCard role="Owner" onRole={changeRole} /> : route === '/owner/shop' ? role === 'Owner' ? <OwnerShopView onToast={onToast} ownerAccountId={accountId} /> : <AccessCard role="Owner" onRole={changeRole} /> : route === '/owner/calendar' ? role === 'Owner' ? <OwnerCalendarView onToast={onToast} ownerAccountId={accountId} /> : <AccessCard role="Owner" onRole={changeRole} /> : route === '/owner/history' ? role === 'Owner' ? <OwnerHistoryView ownerAccountId={accountId} /> : <AccessCard role="Owner" onRole={changeRole} /> : route === '/owner/walkins' ? role === 'Owner' ? <OwnerWalkinsView onToast={onToast} ownerAccountId={accountId} /> : <AccessCard role="Owner" onRole={changeRole} /> : route === '/owner/reports' ? role === 'Owner' ? <ReportsView ownerAccountId={accountId} /> : <AccessCard role="Owner" onRole={changeRole} /> : route === '/admin' ? role === 'Admin' ? <AdminView onToast={onToast} /> : <AccessCard role="Admin" onRole={changeRole} /> : route === '/admin/tags' ? role === 'Admin' ? <AdminTagsView onToast={onToast} /> : <AccessCard role="Admin" onRole={changeRole} /> : route === '/about' ? <InfoPage kind="about" /> : route === '/contact' ? <InfoPage kind="contact" /> : route === '/help' ? <InfoPage kind="help" /> : route === '/privacy' ? <InfoPage kind="privacy" /> : route === '/terms' ? <InfoPage kind="terms" /> : route === '/cookies' ? <InfoPage kind="cookies" /> : route.startsWith('/shops/') ? <ShopView shopId={shopId ?? 'shop-jared'} role={role} onRole={changeRole} onToast={onToast} customerId={currentCustomerId} /> : <HomeView role={role} offline={offline} customerId={currentCustomerId} />;
  return <div className="min-h-screen"><div className="mx-auto flex max-w-[1540px]"><aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-white px-5 py-6 lg:flex"><Link href="/" aria-label="BarberSync home"><Wordmark /></Link><nav className="mt-8 space-y-1">{nav.map((item) => <NavLink key={item.href} item={item} active={route === item.href} badge={item.href === '/favorites' ? savedCount : item.href === '/bookings' ? bookingsUnread : 0} />)}</nav></aside><div className="min-w-0 flex-1"><header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur lg:px-8"><Link href="/" className="lg:hidden"><Wordmark compact /></Link><div className="hidden items-center gap-2 text-xs font-semibold text-muted sm:flex"><span className="h-2 w-2 rounded-full bg-[#4da876]" />Talisay City directory</div><div className="flex items-center gap-2"><button className="btn-quiet" type="button" onClick={() => setTheme((value) => value === 'dark' ? 'light' : 'dark')} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} aria-pressed={theme === 'dark'} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}<span className="hidden md:inline">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span></button>{accountId ? <button className="btn-quiet" type="button" onClick={signOut} aria-label="Sign out"><LogOut size={16} /><span className="hidden md:inline">Sign out</span></button> : <Link className="btn-quiet" href="/login" aria-label="Sign in"><LogIn size={16} /><span className="hidden md:inline">Sign in</span></Link>}<Link href="/profile" className="grid h-10 w-10 place-items-center rounded-xl bg-canvas text-muted hover:text-accent" aria-label="Profile"><UserRound size={17} /></Link></div></header><main className="mx-auto max-w-7xl px-4 py-7 sm:py-10 lg:px-8">{content}</main><Footer /></div></div><div className="fixed bottom-0 left-0 right-0 z-20 border-t border-line bg-white/95 px-2 py-2 backdrop-blur lg:hidden"><div className="mx-auto flex max-w-md items-center justify-around">{nav.slice(0, 4).map((item) => <MobileNavLink key={item.href} item={item} active={route === item.href} badge={item.href === '/favorites' ? savedCount : item.href === '/bookings' ? bookingsUnread : 0} />)}</div></div>{toast ? <Toast message={toast.message} href={toast.href} actionLabel={toast.actionLabel} onClose={() => setToast(null)} /> : null}{showConsent && !['/privacy', '/terms', '/cookies'].includes(route) ? <PolicyConsentModal onAccept={acceptPolicy} /> : null}</div>;
}
function NavLink({ item, active, badge = 0 }: { item: NavItem; active: boolean; badge?: number }): JSX.Element { const Icon = item.icon; return <Link href={item.href} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold transition ${active ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-canvas hover:text-ink'}`}><Icon size={17} /><span>{item.label}</span>{badge > 0 ? <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 py-0.5 text-[11px] font-black text-white">{badge}</span> : null}</Link>; }
function MobileNavLink({ item, active, badge = 0 }: { item: NavItem; active: boolean; badge?: number }): JSX.Element { const Icon = item.icon; return <Link href={item.href} className={`flex min-h-11 min-w-16 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold ${active ? 'bg-accent-soft text-accent' : 'text-muted'}`}><span className="relative"><Icon size={16} />{badge > 0 ? <span className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-black text-white">{badge}</span> : null}</span>{item.label}</Link>; }
