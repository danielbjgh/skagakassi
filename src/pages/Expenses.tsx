import { useEffect, useRef, useState } from 'react';
import { Plus, ReceiptText, Search, RefreshCw, Loader2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { supabase } from '@/integrations/supabase/client';
import { expenseText, type WebExpense, type WebExpenseReversal } from '@/lib/expense-text';
import { toast } from 'sonner';

const money = (amount: number) => `${new Intl.NumberFormat('is-IS', { maximumFractionDigits: 0 }).format(amount)} kr.`;
const newExpense = () => ({ id: crypto.randomUUID(), description: '', category: '', reference: '', expense_date: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Atlantic/Reykjavik' }).format(new Date()), gross: '', rate: 2400, method: 'bank' as WebExpense['method'] });

export default function Expenses() {
  const { language, workspace, demo, employee, setAuthOpen } = useWorkspace();
  const t = expenseText[language];
  const allowed = !!employee?.active && ['Owner', 'Administrator', 'Manager'].includes(employee.role);
  const [rows, setRows] = useState<WebExpense[]>([]);
  const [reversals, setReversals] = useState<WebExpenseReversal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState<ReturnType<typeof newExpense> | null>(null);
  const [reversal, setReversal] = useState<{ id: string; expense_id: string; reason: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const workspaceId = workspace?.id;
  const load = async () => {
    const request = ++generation.current;
    if (!workspaceId || !allowed || demo) { setRows([]); setReversals([]); setLoading(false); return; }
    setLoading(true); setError('');
    const [expenses, reversed] = await Promise.all([
      supabase.from('pos_expenses').select('id,description,category,reference,expense_date,gross,rate,vat,method').eq('workspace_id', workspaceId).order('expense_date', { ascending: false }),
      supabase.from('pos_expense_reversals').select('id,expense_id,reason,created_at').eq('workspace_id', workspaceId),
    ]);
    if (request !== generation.current) return;
    const failure = expenses.error ?? reversed.error;
    if (failure) { setRows([]); setReversals([]); setError(failure.message); }
    else { setRows((expenses.data ?? []) as WebExpense[]); setReversals((reversed.data ?? []) as WebExpenseReversal[]); }
    setLoading(false);
  };
  useEffect(() => { setRows([]); setReversals([]); setForm(null); setReversal(null); void load(); return () => { generation.current++; }; }, [workspaceId, allowed, demo]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || (!form && !reversal)) return;
    setBusy(true);
    const reversing = !!reversal;
    try {
      const { error: failure } = await supabase.rpc('pos_expense_manage', { action: reversing ? 'reverse' : 'create', payload: reversal ?? { ...form!, gross: Number(form!.gross) } });
      if (failure) throw new Error(failure.message);
      setForm(null); setReversal(null); await load(); toast.success(reversing ? t.reversedDone : t.saved);
    } catch (failure) { toast.error(failure instanceof Error ? failure.message : String(failure)); }
    finally { setBusy(false); }
  };
  const reversedById = new Map(reversals.map(row => [row.expense_id, row]));
  const visible = rows.filter(row => `${row.description} ${row.category} ${row.reference}`.toLowerCase().includes(search.toLowerCase()) && (!from || row.expense_date >= from) && (!to || row.expense_date <= to) && (filter === 'all' || reversedById.has(row.id) === (filter === 'reversed')));
  const active = visible.filter(row => !reversedById.has(row.id));
  const sum = active.reduce((total, row) => total + row.gross, 0);
  const tax = active.reduce((total, row) => total + row.vat, 0);
  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="page-title">{t.title}</h1><p className="page-subtitle">{t.intro}</p></div><Button className="h-11 rounded-xl" disabled={!demo && (!allowed || !workspaceId)} onClick={() => demo ? setAuthOpen(true) : setForm(newExpense())}><Plus size={17} />{t.add}</Button></div>
    {demo ? <section className="panel flex flex-wrap items-center gap-4 p-6"><ReceiptText size={32} className="text-primary" /><p className="text-sm text-muted-foreground">{t.login}</p><Button variant="outline" className="rounded-xl" onClick={() => setAuthOpen(true)}>{t.add}</Button></section> : !allowed ? <p className="panel p-6 text-sm text-muted-foreground">{t.forbidden}</p> : <>
      <p className="rounded-2xl border bg-primary/5 p-5 text-xs leading-relaxed">{t.notice}</p>
      <div className="grid gap-4 sm:grid-cols-3">{[[t.total, sum], [t.vat, tax], [t.net, sum - tax]].map(([label, value]) => <article key={String(label)} className="panel p-5"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-3 text-2xl font-semibold text-primary">{money(Number(value))}</p></article>)}</div>
      <section className="panel overflow-hidden"><div className="flex flex-wrap items-end gap-3 border-b p-4"><div className="relative min-w-48 flex-1"><Search size={16} className="absolute left-3 top-3.5 text-muted-foreground" /><Input className="h-11 rounded-xl pl-10" value={search} placeholder={t.search} onChange={e => setSearch(e.target.value)} /></div>{([[t.from, from, setFrom], [t.to, to, setTo]] as const).map(([label, value, change]) => <label key={label} className="text-xs font-medium">{label}<Input type="date" className="mt-1 h-11 rounded-xl" value={value} onChange={e => change(e.target.value)} /></label>)}<select className="h-11 rounded-xl border bg-background px-3 text-sm" aria-label={t.status} value={filter} onChange={e => setFilter(e.target.value)}><option value="all">{t.all}</option><option value="active">{t.active}</option><option value="reversed">{t.reversed}</option></select><Button variant="outline" className="h-11 rounded-xl" disabled={loading} onClick={() => void load()}><RefreshCw size={16} />{t.refresh}</Button></div>
        {error ? <p role="alert" className="p-6 text-sm text-destructive">{t.unavailable} {error}</p> : loading ? <p className="flex items-center gap-3 p-6 text-sm text-muted-foreground"><Loader2 size={18} className="animate-spin" />{t.loading}</p> : <div className="overflow-x-auto"><table className="data-table"><thead><tr>{[t.date, t.description, t.gross, t.vat, t.method, t.status, t.reverse].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{visible.map(row => <tr key={row.id}><td>{row.expense_date}</td><td><p className="font-medium">{row.description}</p><p className="mt-1 text-xs text-muted-foreground">{row.category} · {row.reference || '—'}</p>{reversedById.has(row.id) && <p className="mt-1 max-w-sm break-words text-xs text-muted-foreground">{t.reason}: {reversedById.get(row.id)!.reason}</p>}</td><td className="whitespace-nowrap font-medium">{money(row.gross)}</td><td className="whitespace-nowrap">{money(row.vat)}<p className="text-xs text-muted-foreground">{row.rate / 100}%</p></td><td>{t[row.method]}</td><td><span className={reversedById.has(row.id) ? 'status-warning' : 'status-good'}>{reversedById.has(row.id) ? t.reversed : t.active}</span></td><td><Button variant="ghost" className="rounded-xl" disabled={busy || reversedById.has(row.id)} aria-label={`${t.reverse}: ${row.description}`} onClick={() => setReversal({ id: crypto.randomUUID(), expense_id: row.id, reason: '' })}><Undo2 size={16} /></Button></td></tr>)}</tbody></table>{!visible.length && <p className="empty-state">{t.empty}</p>}</div>}
      </section>
    </>}
    <Dialog open={!!form || !!reversal} onOpenChange={open => { if (!open && !busy) { setForm(null); setReversal(null); } }}><DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl p-6"><DialogHeader><DialogTitle>{reversal ? t.reverse : t.add}</DialogTitle><DialogDescription>{reversal ? t.reversalHelp : t.notice}</DialogDescription></DialogHeader><form onSubmit={save}><fieldset disabled={busy} className="space-y-4">{reversal ? <label className="block text-sm font-medium">{t.reason}<Input required minLength={3} maxLength={500} className="mt-2 h-11 rounded-xl" value={reversal.reason} onChange={e => setReversal({ ...reversal, reason: e.target.value })} /></label> : form && <>
      {(['description', 'category', 'reference'] as const).map(key => <label key={key} className="block text-sm font-medium">{t[key]}<Input className="mt-2 h-11 rounded-xl" required={key !== 'reference'} minLength={key === 'description' ? 2 : key === 'category' ? 1 : undefined} maxLength={{ description: 500, category: 100, reference: 120 }[key]} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>)}
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">{t.date}<Input required type="date" className="mt-2 h-11 rounded-xl" value={form.expense_date} onChange={e => setForm({ ...form, expense_date: e.target.value })} /></label><label className="text-sm font-medium">{t.gross}<Input required type="number" min={1} max={10000000000} step={1} className="mt-2 h-11 rounded-xl" value={form.gross} onChange={e => setForm({ ...form, gross: e.target.value })} /></label></div>
      <label className="block text-sm font-medium">{t.rate}<select className="mt-2 h-11 w-full rounded-xl border bg-background px-3" value={form.rate} onChange={e => setForm({ ...form, rate: Number(e.target.value) })}><option value={2400}>24%</option><option value={1100}>11%</option><option value={0}>{t.zero}</option></select></label><label className="block text-sm font-medium">{t.method}<select className="mt-2 h-11 w-full rounded-xl border bg-background px-3" value={form.method} onChange={e => setForm({ ...form, method: e.target.value as WebExpense['method'] })}>{(['bank', 'card', 'cash'] as const).map(method => <option value={method} key={method}>{t[method]}</option>)}</select></label>
    </>}<div className="flex justify-end gap-3 pt-2"><Button type="button" variant="outline" className="rounded-xl" onClick={() => { setForm(null); setReversal(null); }}>{t.cancel}</Button><Button type="submit" className="rounded-xl">{busy && <Loader2 size={16} className="animate-spin" />}{reversal ? t.reverse : t.save}</Button></div></fieldset></form></DialogContent></Dialog>
  </div>;
}
