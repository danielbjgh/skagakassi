import { useMemo, useState } from 'react';
import { BadgeCheck, UserPlus, Users, UserRoundCheck, UserRoundX, Mail, Search, Download, Pencil, History, Link2, ShieldCheck, ArrowUpDown, RefreshCw } from 'lucide-react';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { useEmployees } from '@/hooks/use-employees';
import { EmployeeEditor } from '@/components/EmployeeEditor';
import { EmployeeHistory } from '@/components/EmployeeHistory';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { employeeNumber, employeeRoles, roleTranslation, type Employee, type EmployeeForm, type EmployeeInvitation } from '@/lib/employees';
import { dateTime, exportCSV } from '@/lib/pos';
import { toast } from 'sonner';

export default function Employees() {
  const { t, session, demo, canManageEmployees, setAuthOpen } = useWorkspace();
  const { employees, invitations, locations, loading, error, reload, mutate } = useEmployees();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [tab, setTab] = useState<'employees'|'invitations'>('employees');
  const [ascending, setAscending] = useState(true);
  const [page, setPage] = useState(0);
  const [editor, setEditor] = useState<{ employee: Employee | null; requestId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkId, setLinkId] = useState<string | null>(null);
  const [revoke, setRevoke] = useState<EmployeeInvitation | null>(null);
  const [history, setHistory] = useState<Employee | null>(null);
  const pending = invitations.filter(invite => invite.status === 'pending');
  const filtered = useMemo(() => employees.filter(person =>
    (role === 'all' || person.role === role) && (status === 'all' || person.active === (status === 'active')) &&
    `${person.name} ${person.email} ${person.phone} ${employeeNumber(person.number)}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())
  ).sort((a, b) => (ascending ? 1 : -1) * a.name.localeCompare(b.name)), [employees, role, status, search, ascending]);
  const filteredInvites = invitations.filter(invite => (role === 'all' || invite.role === role) && `${invite.name} ${invite.email}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const rowsCount = tab === 'employees' ? filtered.length : filteredInvites.length;
  const inviteUrl = linkId ? new URL('/join/' + linkId, window.location.origin).href : '';
  const startInvite = () => {
    if (demo) { setAuthOpen(true); toast.info(t('staffSignIn')); return; }
    setEditor({ employee: null, requestId: crypto.randomUUID() });
  };
  const save = async (form: EmployeeForm) => {
    if (!editor || busy) return;
    setBusy(true);
    try {
      const id = await mutate(editor.employee ? 'update' : 'invite', { ...form, ...(editor.employee ? { id: editor.employee.id } : { request_id: editor.requestId }) });
      if (!editor.employee) setLinkId(id);
      setEditor(null); setPage(0);
    } catch (failure) { toast.error((failure as Error).message); }
    finally { setBusy(false); }
  };
  const revokeInvitation = async () => {
    if (!revoke || busy) return;
    setBusy(true);
    try { await mutate('revoke', { id: revoke.id }); setRevoke(null); setPage(0); }
    catch (failure) { toast.error((failure as Error).message); }
    finally { setBusy(false); }
  };
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(inviteUrl); toast.success(t('staffCopied')); }
    catch { toast.info(t('staffCopyFailed')); }
  };
  const exportEmployees = () => exportCSV('employees.csv', filtered.map(person => ({
    employee_number: employeeNumber(person.number), name: person.name, email: person.email, phone: person.phone,
    role: t(roleTranslation[person.role]), status: t(person.active ? 'staffActive' : 'staffInactive'),
    locations: person.role === 'Owner' ? t('staffAllLocations') : locations.filter(place => person.location_ids.includes(place.id)).map(place => place.name).join('; '),
  })));
  if (!demo && !canManageEmployees) return <section className="panel flex min-h-[400px] flex-col items-center justify-center p-8 text-center"><ShieldCheck size={42} strokeWidth={1.5} className="mb-5 text-primary"/><h1 className="page-title">{t('employees')}</h1><p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">{t('staffForbidden')}</p></section>;
  return <div className="space-y-6 animate-in fade-in duration-300">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="page-title">{t('employees')}</h1><p className="page-subtitle">{t('employeesSub')}</p></div><div className="flex gap-2"><Button variant="outline" className="h-10 rounded-lg text-xs" onClick={exportEmployees} disabled={loading || !filtered.length}><Download size={14}/>{t('export')}</Button><Button className="h-10 rounded-lg text-xs" onClick={startInvite}><UserPlus size={15}/>{t('staffInvite')}</Button></div></div>
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{[
      {key:'staffTotal' as const,value:employees.length,icon:Users,color:'teal'},
      {key:'staffActiveCount' as const,value:employees.filter(person => person.active).length,icon:UserRoundCheck,color:'green'},
      {key:'staffInactiveCount' as const,value:employees.filter(person => !person.active).length,icon:UserRoundX,color:'orange'},
      {key:'staffPendingCount' as const,value:pending.length,icon:Mail,color:'blue'},
    ].map(metric => <div className="metric-card" key={metric.key}><div className="flex items-center justify-between gap-2"><p className="text-xs text-muted-foreground">{t(metric.key)}</p><span className={`metric-icon metric-${metric.color}`}><metric.icon size={17}/></span></div><p className="mt-4 text-[27px] font-semibold tracking-tight">{loading ? '—' : metric.value}</p></div>)}</div>
    <section className="panel overflow-hidden">
      <div className="flex items-center justify-between border-b px-5"><div className="flex gap-5">{(['employees','invitations'] as const).map(value => <button key={value} className={`flex items-center gap-2 border-b-2 py-4 text-xs font-medium ${tab === value ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`} onClick={() => { setTab(value); setPage(0); setStatus('all'); }}>{t(value === 'employees' ? 'staffList' : 'staffInvitations')}<span className="rounded-md bg-background px-1.5 py-0.5 text-[10px]">{value === 'employees' ? employees.length : pending.length}</span></button>)}</div><button onClick={reload} disabled={loading} title={t('refresh')} className="rounded-lg p-2 text-muted-foreground hover:bg-background"><RefreshCw size={15} className={loading?'animate-spin':''}/></button></div>
      <div className="flex flex-wrap gap-3 p-5"><div className="relative min-w-[200px] flex-1"><Search size={16} className="absolute left-3 top-3 text-muted-foreground"/><Input value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} placeholder={t('searchRecords')} className="h-10 rounded-lg pl-9 text-xs"/></div><select className="filter-select" value={role} onChange={e => { setRole(e.target.value); setPage(0); }}><option value="all">{t('staffAllRoles')}</option>{employeeRoles.map(value => <option key={value} value={value}>{t(roleTranslation[value])}</option>)}</select>{tab === 'employees' && <select className="filter-select" value={status} onChange={e => { setStatus(e.target.value); setPage(0); }}><option value="all">{t('allStatus')}</option><option value="active">{t('staffActive')}</option><option value="inactive">{t('staffInactive')}</option></select>}</div>
      {loading ? <div className="empty-state flex items-center justify-center gap-3"><span className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent"/>{t('loading')}</div> : error ? <div className="px-5 pb-8"><p className="text-sm text-destructive">{error}</p><Button variant="outline" className="mt-4 rounded-xl" onClick={reload}>{t('refresh')}</Button></div> : <div className="overflow-x-auto">
        {tab === 'employees' ? <table className="data-table"><thead><tr><th><button className="flex items-center gap-1.5" onClick={() => setAscending(!ascending)}>{t('staffName')}<ArrowUpDown size={11}/></button></th><th>{t('staffRole')}</th><th>{t('staffLocations')}</th><th>{t('status')}</th><th>{t('transactions')}</th><th/></tr></thead><tbody>{filtered.slice(page*10,page*10+10).map(person => <tr key={person.id}><td><button className="flex items-center gap-3 text-left" onClick={() => setHistory(person)}><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-semibold ${person.active?'bg-primary/8 text-primary':'bg-muted text-muted-foreground'}`}>{person.name.split(' ').map(part => part[0]).slice(0,2).join('')}</span><span><span className="block text-xs font-medium">{person.name}</span><span className="mt-1 block text-[10px] text-muted-foreground">{person.email}</span><span className="mt-1 block text-[9px] tracking-wide text-muted-foreground">{employeeNumber(person.number)}</span></span></button></td><td><span className="flex items-center gap-1.5 text-xs"><BadgeCheck size={14} className="text-primary"/>{t(roleTranslation[person.role])}</span></td><td className="max-w-[180px] text-xs text-muted-foreground">{person.role==='Owner'?t('staffAllLocations'):locations.filter(place => person.location_ids.includes(place.id)).map(place => place.name).join(', ')||'—'}</td><td><span className={person.active?'status-good':'status-warning'}>● {t(person.active?'staffActive':'staffInactive')}</span></td><td className="text-xs font-medium">{person.sales_count}</td><td><div className="flex gap-1.5"><button title={t('staffHistory')} className="rounded-lg border p-2 text-muted-foreground hover:bg-background" onClick={() => setHistory(person)}><History size={14}/></button><button title={t('staffEdit')} className="rounded-lg border p-2 text-primary hover:bg-primary/5 disabled:opacity-30" disabled={person.role==='Owner' && session?.user.id!==person.id && !demo} onClick={() => { if(demo){setAuthOpen(true);toast.info(t('staffSignIn'));}else setEditor({employee:person,requestId:crypto.randomUUID()}); }}><Pencil size={14}/></button></div></td></tr>)}</tbody></table> : <table className="data-table"><thead><tr><th>{t('staffName')}</th><th>{t('staffRole')}</th><th>{t('status')}</th><th>{t('to')}</th><th/></tr></thead><tbody>{filteredInvites.slice(page*10,page*10+10).map(invite => <tr key={invite.id}><td><p className="text-xs font-medium">{invite.name}</p><p className="mt-1 text-[10px] text-muted-foreground">{invite.email}</p></td><td className="text-xs">{t(roleTranslation[invite.role])}</td><td><span className={invite.status==='accepted'?'status-good':invite.status==='pending'?'status-warning':'status-danger'}>{t(invite.status==='accepted'?'staffAccepted':invite.status==='pending'?'staffPending':invite.status==='expired'?'staffExpired':'staffRevoked')}</span></td><td className="text-[11px] text-muted-foreground">{dateTime(invite.expires_at)}</td><td>{invite.status==='pending'&&<div className="flex gap-2"><Button size="sm" variant="outline" className="h-8 rounded-lg text-[10px]" onClick={() => setLinkId(invite.id)}><Link2 size={12}/>{t('staffLink')}</Button><Button size="sm" variant="ghost" className="h-8 rounded-lg text-[10px] text-destructive" onClick={() => setRevoke(invite)}>{t('staffRevoke')}</Button></div>}</td></tr>)}</tbody></table>}
        {!rowsCount && <div className="empty-state"><Users size={28} className="mx-auto mb-3 text-primary/70"/><p className="font-medium text-foreground">{t(search || role!=='all' || status!=='all'?'noResults':'staffEmpty')}</p><p className="mt-2 text-xs">{t('staffEmptyHelp')}</p></div>}
      </div>}
      {!loading && !error && <div className="flex items-center justify-between border-t px-5 py-3 text-[11px] text-muted-foreground"><span>{rowsCount} {t('records')}</span><div className="flex items-center gap-3"><Button variant="outline" size="sm" className="h-7 rounded-lg" disabled={!page} onClick={() => setPage(page-1)}>←</Button><span>{page+1} / {Math.max(1,Math.ceil(rowsCount/10))}</span><Button variant="outline" size="sm" className="h-7 rounded-lg" disabled={(page+1)*10>=rowsCount} onClick={() => setPage(page+1)}>→</Button></div></div>}
    </section>
    <div className="flex items-start gap-2.5 rounded-xl border border-primary/15 bg-primary/5 p-4"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-primary"/><p className="text-[11px] leading-relaxed text-muted-foreground">{t('staffRolesNotice')}</p></div>
    {editor && <EmployeeEditor key={editor.requestId} employee={editor.employee} locations={locations} busy={busy} onClose={() => setEditor(null)} onSave={save}/>}
    {history && <EmployeeHistory key={history.id} employee={history} employees={employees} locations={locations} onClose={() => setHistory(null)}/>}
    <Dialog open={!!linkId} onOpenChange={open => { if(!open)setLinkId(null); }}><DialogContent className="rounded-2xl"><DialogHeader><div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Mail size={22}/></div><DialogTitle>{t('staffLink')}</DialogTitle><DialogDescription>{t('staffManualShare')}</DialogDescription></DialogHeader><Input readOnly value={inviteUrl} className="h-11 text-xs" onFocus={event => event.target.select()}/><Button className="h-11 rounded-xl" onClick={copyLink}><Link2 size={15}/>{t('staffCopy')}</Button></DialogContent></Dialog>
    <AlertDialog open={!!revoke} onOpenChange={open => { if(!open&&!busy)setRevoke(null); }}><AlertDialogContent className="rounded-2xl bg-card"><AlertDialogHeader><AlertDialogTitle>{t('staffRevokeConfirm')}</AlertDialogTitle><AlertDialogDescription>{revoke?.email} · {t('staffRevokeHelp')}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy} className="rounded-xl">{t('cancel')}</AlertDialogCancel><AlertDialogAction disabled={busy} className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={event => { event.preventDefault(); revokeInvitation(); }}>{busy?t('loading'):t('staffRevoke')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}
