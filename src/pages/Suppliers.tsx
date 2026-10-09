import { useEffect, useRef, useState } from 'react';
import { Plus, Search, Truck, RefreshCw, Pencil, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { supabase } from '@/integrations/supabase/client';
import { supplierText } from '@/lib/supplier-text';
import { toast } from 'sonner';

interface Supplier { id: string; name: string; email: string; phone: string; address: string; reference: string; active: boolean; version: number }
const newSupplier = (): Supplier => ({ id: crypto.randomUUID(), name: '', email: '', phone: '', address: '', reference: '', active: true, version: 0 });

export default function Suppliers() {
  const { language, workspace, demo, canManage, setAuthOpen } = useWorkspace();
  const t = supplierText[language];
  const [rows, setRows] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState<Supplier | null>(null);
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  const workspaceId = workspace?.id;
  const load = async () => {
    const generation = ++request.current;
    if (!workspaceId || !canManage || demo) { setRows([]); return; }
    setLoading(true); setError('');
    const { data, error: failure } = await supabase.from('pos_suppliers').select('id,name,email,phone,address,reference,active,version').eq('workspace_id', workspaceId).order('name');
    if (generation !== request.current) return;
    if (failure) { setRows([]); setError(failure.message); } else setRows((data ?? []) as Supplier[]);
    setLoading(false);
  };
  useEffect(() => { setRows([]); setForm(null); void load(); return () => { request.current++; }; }, [workspaceId, canManage, demo]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form || busy) return;
    setBusy(true);
    try {
      const { error: failure } = await supabase.rpc('pos_supplier_save', { payload: form });
      if (failure) throw failure;
      setForm(null); await load(); toast.success(t.saved);
    } catch (failure) { toast.error(failure instanceof Error ? failure.message : String((failure as { message: string }).message)); }
    finally { setBusy(false); }
  };
  const visible = rows.filter(row => `${row.name} ${row.email} ${row.phone} ${row.reference}`.toLowerCase().includes(search.toLowerCase()) && (filter === 'all' || row.active === (filter === 'active')));
  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="page-title">{t.title}</h1><p className="page-subtitle">{t.intro}</p></div><Button className="h-11 rounded-xl" disabled={!demo && (!workspaceId || !canManage)} onClick={() => demo ? setAuthOpen(true) : setForm(newSupplier())}><Plus size={17} />{t.add}</Button></div>
    {demo ? <section className="panel flex items-center gap-4 p-6"><Truck className="shrink-0 text-primary" size={32} /><p className="text-sm text-muted-foreground">{t.login}</p><Button variant="outline" className="ml-auto rounded-xl" onClick={() => setAuthOpen(true)}>{t.add}</Button></section> : !canManage ? <p className="panel p-6 text-sm text-muted-foreground">{t.forbidden}</p> : <>
      <section className="panel flex flex-wrap items-center gap-4 p-5"><span className="rounded-xl bg-primary/10 p-3 text-primary"><Truck size={24} /></span><div><p className="text-xs text-muted-foreground">{t.count}</p><p className="text-2xl font-semibold">{rows.length}</p></div><p className="ml-auto max-w-md text-xs leading-relaxed text-muted-foreground">{t.history}</p></section>
      <section className="panel overflow-hidden"><div className="flex flex-wrap gap-3 border-b p-4"><div className="relative min-w-48 flex-1"><Search size={16} className="absolute left-3 top-3 text-muted-foreground" /><Input className="h-11 rounded-xl pl-10" placeholder={t.search} value={search} onChange={e => setSearch(e.target.value)} /></div><select className="filter-select rounded-xl" aria-label={t.active} value={filter} onChange={e => setFilter(e.target.value)}><option value="all">{t.all}</option><option value="active">{t.active}</option><option value="inactive">{t.inactive}</option></select><Button variant="outline" className="h-11 rounded-xl" disabled={loading} onClick={() => void load()}><RefreshCw size={16} />{t.refresh}</Button></div>
        {error ? <p role="alert" className="p-6 text-sm text-destructive">{t.unavailable} {error}</p> : loading ? <p className="flex items-center gap-3 p-6 text-sm text-muted-foreground"><Loader2 className="animate-spin" size={18} />{t.loading}</p> : <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>{t.name}</th><th>{t.email}</th><th>{t.phone}</th><th>{t.reference}</th><th>{t.active}</th><th><span className="sr-only">{t.edit}</span></th></tr></thead><tbody>{visible.map(row => <tr key={row.id}><td><p className="font-medium">{row.name}</p><p className="mt-1 text-xs text-muted-foreground">{row.address}</p></td><td>{row.email || '—'}</td><td>{row.phone || '—'}</td><td>{row.reference || '—'}</td><td><span className={row.active ? 'status-good' : 'status-warning'}>{row.active ? t.active : t.inactive}</span></td><td><Button variant="ghost" className="rounded-xl" aria-label={`${t.edit}: ${row.name}`} onClick={() => setForm({ ...row })}><Pencil size={16} /></Button></td></tr>)}</tbody></table>{!visible.length && <p className="empty-state">{t.empty}</p>}</div>}
      </section>
    </>}
    <Dialog open={!!form} onOpenChange={open => { if (!open && !busy) setForm(null); }}><DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl p-6"><DialogHeader><DialogTitle>{form?.version ? t.edit : t.add}</DialogTitle><DialogDescription>{t.history}</DialogDescription></DialogHeader>{form && <form onSubmit={save}><fieldset disabled={busy} className="space-y-4">{(['name', 'email', 'phone', 'address', 'reference'] as const).map(key => <label key={key} className="block text-sm font-medium">{t[key]}<Input className="mt-2 h-11 rounded-xl" type={key === 'email' ? 'email' : 'text'} required={key === 'name'} minLength={key === 'name' ? 2 : undefined} maxLength={{name:160,email:200,phone:80,address:500,reference:120}[key]} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>)}<label className="flex items-center justify-between rounded-xl border p-4 text-sm font-medium">{t.active}<Switch checked={form.active} onCheckedChange={active => setForm({ ...form, active })} /></label><div className="flex justify-end gap-3 pt-2"><Button type="button" variant="outline" className="rounded-xl" onClick={() => setForm(null)}>{t.cancel}</Button><Button type="submit" className="rounded-xl">{busy && <Loader2 className="animate-spin" size={16} />}{t.save}</Button></div></fieldset></form>}</DialogContent></Dialog>
  </div>;
}
