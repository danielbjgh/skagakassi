import type { ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import type { LocalRetailCommand, LocalRetailData, LocalRetailResult } from '@/lib/local-retail';
import type { DesktopLanguage } from '@/lib/desktop-api';
export interface RetailProps { data: LocalRetailData; language: DesktopLanguage; busy: boolean; run: (command: LocalRetailCommand, done?: (result: LocalRetailResult) => void) => Promise<void> }
export const key = () => crypto.randomUUID();
export const isk = (amount: number) => new Intl.NumberFormat('is-IS', { maximumFractionDigits: 0 }).format(amount) + ' kr.';
export const date = (value: string) => new Intl.DateTimeFormat('is-IS', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Atlantic/Reykjavik' }).format(new Date(value));
export function Field({ label, value, onChange, numeric = false }: { label: string; value: string | number; onChange: (value: string) => void; numeric?: boolean }) { return <label className="block space-y-2 text-sm font-medium"><span>{label}</span><Input type={numeric ? 'number' : 'text'} step={numeric ? 1 : undefined} className="h-11 rounded-xl bg-background/60" value={value} onChange={e=>onChange(e.target.value)} /></label>; }
export function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) { return <label className="block space-y-2 text-sm font-medium"><span>{label}</span><select className="h-11 w-full rounded-xl border bg-background px-3" value={value} onChange={e=>onChange(e.target.value)}>{children}</select></label>; }
export function Panel({ children }: { children: ReactNode }) { return <section className="space-y-5 rounded-2xl border bg-card p-5 sm:p-6">{children}</section>; }
