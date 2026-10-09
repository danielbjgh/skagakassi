import { useEffect, useRef, useState } from 'react';
import { Archive, ArrowLeft, ArrowRight, CheckCircle2, Database, FileText, History, Loader2, LogOut, Monitor, Settings2, ShieldCheck, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import DesktopConfiguration, { type DesktopConfigurationMode, type DesktopRequest } from '@/components/DesktopConfiguration';
import DesktopRetail from '@/components/DesktopRetail';
import { defaultDesktopSettings, type DesktopSettings, type DesktopState } from '@/lib/desktop-api';
import { desktopText } from '@/lib/desktop-text';

const steps = ['language', 'business', 'vat', 'administrator', 'register', 'scanner', 'printer', 'drawer', 'display', 'backups', 'finish'] as const;
const sections = [
  { key: 'overview', icon: Monitor }, { key: 'retail', icon: Store }, { key: 'business', icon: Store }, { key: 'language', icon: Settings2 }, { key: 'vat', icon: FileText },
  { key: 'register', icon: Database }, { key: 'receipt', icon: FileText }, { key: 'hardware', icon: Settings2 },
  { key: 'backups', icon: Archive }, { key: 'security', icon: ShieldCheck }, { key: 'audit', icon: History },
] as const;
type Section = typeof sections[number]['key'];

export default function DesktopFoundation() {
  const api = window.nordurDesktop!;
  const [state, setState] = useState<DesktopState | null>(null);
  const [draft, setDraft] = useState<DesktopSettings>(defaultDesktopSettings);
  const [administrator, setAdministrator] = useState({ name: '', username: '', password: '' });
  const [login, setLogin] = useState({ username: '', password: '' });
  const [step, setStep] = useState(0);
  const [section, setSection] = useState<Section>('overview');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ error: boolean; message: string } | null>(null);
  const lastActivity = useRef(Date.now());
  const lastHeartbeat = useRef(Date.now());
  const t = desktopText[draft.language];
  const apply = (next: DesktopState) => {
    setState(next);
    if (next.settings) setDraft(next.settings);
    else if (next.initialized) setDraft(previous => ({ ...defaultDesktopSettings(), language: next.language ?? previous.language }));
    lastActivity.current = Date.now();
    lastHeartbeat.current = Date.now();
  };
  const request: DesktopRequest = async (action, success) => {
    setBusy(true); setNotice(null); lastActivity.current = Date.now();
    try { await action(); if (success) setNotice({ error: false, message: success }); }
    catch (error) {
      setNotice({ error: true, message: error instanceof Error ? error.message : String(error) });
      try { const next = await api.getState(); setState(next); if (next.initialized && !next.user) setDraft(previous => ({ ...defaultDesktopSettings(), language: previous.language })); } catch { /* Keep the original actionable error visible. */ }
    } finally { setBusy(false); }
  };
  useEffect(() => { void request(async () => apply(await api.getState())); }, []);
  useEffect(() => {
    if (!state?.user || !state.settings) return;
    const activity = () => { lastActivity.current = Date.now(); };
    window.addEventListener('pointerdown', activity); window.addEventListener('keydown', activity); window.addEventListener('wheel', activity);
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivity.current >= state.settings!.security.idleMinutes * 60_000) {
        void request(async () => { apply(await api.logout()); setLogin({ username: '', password: '' }); });
      } else if (Date.now() - lastActivity.current < 30_000 && Date.now() - lastHeartbeat.current >= 30_000) {
        lastHeartbeat.current = Date.now();
        void api.touchSession().catch(() => request(async () => apply(await api.getState())));
      }
    }, 5_000);
    return () => { window.clearInterval(timer); window.removeEventListener('pointerdown', activity); window.removeEventListener('keydown', activity); window.removeEventListener('wheel', activity); };
  }, [state?.user?.id, state?.settings?.security.idleMinutes]);
  const dirty = !!state?.settings && JSON.stringify(draft) !== JSON.stringify(state.settings);
  const notification = notice && <div role={notice.error ? 'alert' : 'status'} className={`mb-5 break-words rounded-2xl border p-4 text-sm leading-relaxed ${notice.error ? 'border-red-200 bg-red-50 text-red-900' : 'border-teal-200 bg-teal-50 text-teal-900'}`}>{notice.message}</div>;
  const brand = <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><Store size={24} /></span><div><p className="text-lg font-semibold tracking-tight">Skaga <span className="text-primary">Kassi</span></p><p className="text-xs text-muted-foreground">{t.local}</p></div></div>;
  const save = () => request(async () => apply(await api.saveSettings(draft)), t.saved);
  const canAdvance = () => {
    if (steps[step] === 'business') return !!draft.business.name.trim();
    if (steps[step] === 'administrator') return !!administrator.name.trim() && !!administrator.username.trim() && administrator.password.length >= 12;
    if (steps[step] === 'register') return !!draft.register.name.trim();
    return true;
  };
  if (!state) return <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-8 p-8">{brand}{notification}<div className="rounded-3xl border bg-card p-8"><Loader2 className="mb-5 animate-spin text-primary" /><p>{t.loading}</p>{notice?.error && <Button className="mt-5 rounded-xl" onClick={() => void request(async () => apply(await api.getState()))}>{t.retry}</Button>}</div></main>;
  if (!state.initialized) return <main className="mx-auto min-h-screen max-w-5xl px-5 py-8 sm:p-10"><div className="mb-10 flex items-center justify-between gap-4">{brand}<span className="rounded-full border bg-card px-4 py-2 text-xs font-medium text-primary">{t.step} {step + 1} / {steps.length}</span></div><div className="mb-7"><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t.welcome}</h1><p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t.setupIntro}</p></div>{notification}<div className="grid gap-5 lg:grid-cols-[200px_1fr]"><aside className="flex gap-2 overflow-auto rounded-2xl border bg-card p-3 lg:flex-col">{steps.map((key, index) => <div key={key} className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-xs ${index === step ? 'bg-primary/10 font-semibold text-primary' : 'text-muted-foreground'}`}><span className={`flex h-6 w-6 items-center justify-center rounded-full ${index < step ? 'bg-primary text-primary-foreground' : 'border'}`}>{index < step ? <CheckCircle2 size={15} /> : index + 1}</span>{t[key]}</div>)}</aside><section className="rounded-3xl border bg-card p-6 sm:p-8"><h2 className="mb-6 text-xl font-semibold">{steps[step] === 'finish' ? t.review : t[steps[step]]}</h2><fieldset disabled={busy} className="space-y-6">
    {steps[step] === 'administrator' ? <div className="space-y-5">{(['name', 'username', 'password'] as const).map(key => <label key={key} className="block space-y-2 text-sm font-medium"><span>{t[key]}</span><Input className="h-12 rounded-xl bg-background/60" type={key === 'password' ? 'password' : 'text'} autoComplete={key === 'password' ? 'new-password' : key === 'username' ? 'username' : 'name'} maxLength={key === 'password' ? 128 : 120} value={administrator[key]} onChange={event => setAdministrator({ ...administrator, [key]: event.target.value })} /></label>)}<p className="text-sm leading-relaxed text-muted-foreground">{t.passwordHelp}</p></div>
      : steps[step] === 'finish' ? <div className="space-y-4"><div className="rounded-2xl bg-primary/5 p-5"><p className="text-lg font-semibold">{draft.business.name}</p><p className="mt-2 text-sm">{administrator.name} · {administrator.username}</p><p className="mt-2 text-sm">{draft.register.name} · {draft.vat.standard / 100}% / {draft.vat.reduced / 100}%</p></div><p className="text-sm leading-relaxed text-muted-foreground">{t.scope}</p></div>
      : <DesktopConfiguration mode={steps[step] as DesktopConfigurationMode} settings={draft} onChange={setDraft} api={api} request={request} setup />}
    <div className="flex justify-between gap-3 border-t pt-6"><Button type="button" variant="outline" className="h-12 rounded-xl" disabled={step === 0} onClick={() => { setStep(step - 1); setNotice(null); }}><ArrowLeft size={16} />{t.back}</Button><Button type="button" className="h-12 rounded-xl px-6" onClick={() => { if (!canAdvance()) { setNotice({ error: true, message: t.validation }); return; } if (step < steps.length - 1) { setStep(step + 1); setNotice(null); } else void request(async () => { apply(await api.setup({ settings: draft, administrator })); setAdministrator({ name: '', username: '', password: '' }); }, t.setupDone); }}>{busy && <Loader2 size={16} className="animate-spin" />}{step === steps.length - 1 ? t.finish : t.next}<ArrowRight size={16} /></Button></div>
  </fieldset></section></div></main>;
  if (!state.user) return <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-8 px-5 py-10">{brand}<section className="rounded-3xl border bg-card p-8"><ShieldCheck className="mb-5 text-primary" size={32} /><h1 className="text-2xl font-semibold">{t.login}</h1><p className="mb-7 mt-3 text-sm leading-relaxed text-muted-foreground">{t.loginIntro}</p>{notification}<form onSubmit={event => { event.preventDefault(); void request(async () => { apply(await api.login(login.username, login.password)); setLogin({ username: '', password: '' }); setSection('overview'); }); }}><fieldset disabled={busy} className="space-y-5"><label className="block space-y-2 text-sm font-medium">{t.username}<Input required className="mt-2 h-12 rounded-xl" autoComplete="username" maxLength={80} value={login.username} onChange={event => setLogin({ ...login, username: event.target.value })} /></label><label className="block space-y-2 text-sm font-medium">{t.password}<Input required className="mt-2 h-12 rounded-xl" autoComplete="current-password" type="password" maxLength={128} value={login.password} onChange={event => setLogin({ ...login, password: event.target.value })} /></label><Button type="submit" className="h-12 w-full rounded-xl">{busy && <Loader2 size={16} className="animate-spin" />}{t.login}</Button></fieldset></form></section></main>;
  return <main className="min-h-screen"><header className="flex flex-wrap items-center justify-between gap-4 border-b bg-card px-5 py-5 sm:px-8">{brand}<div className="flex items-center gap-4"><div className="text-right"><p className="text-sm font-semibold">{state.user.name}</p><p className="text-xs text-muted-foreground">{t.owner}</p></div><Button variant="outline" className="h-11 rounded-xl" disabled={busy} onClick={() => void request(async () => { apply(await api.logout()); setLogin({ username: '', password: '' }); setNotice(null); })}><LogOut size={16} />{t.logout}</Button></div></header><div className="mx-auto grid max-w-7xl gap-6 px-5 py-7 lg:grid-cols-[220px_1fr] sm:px-8"><aside className="h-fit rounded-2xl border bg-card p-3"><nav className="flex gap-2 overflow-auto lg:flex-col">{sections.map(item => <button key={item.key} disabled={busy} onClick={() => { if (state.settings) setDraft(state.settings); setSection(item.key); setNotice(null); }} className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-sm transition-colors ${section === item.key ? 'bg-primary/10 font-semibold text-primary' : 'text-muted-foreground hover:bg-background'}`}><item.icon size={18} />{t[item.key]}</button>)}</nav></aside><section className="min-w-0"><div className="mb-6 flex items-center justify-between gap-4"><div><p className="mb-2 text-xs font-medium uppercase tracking-widest text-primary">{t.foundation}</p><h1 className="text-3xl font-semibold tracking-tight">{t[section]}</h1></div>{!['overview', 'audit', 'retail'].includes(section) && <Button className="h-11 rounded-xl" disabled={busy || !dirty} onClick={() => void save()}>{busy ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}{t.save}</Button>}</div>{notification}
    {section === 'retail' ? <DesktopRetail api={api} settings={state.settings!} request={request} busy={busy} onChanged={async () => apply(await api.getState())} /> : section === 'overview' ? <div className="space-y-5"><div className="rounded-3xl border bg-primary/5 p-7"><Database size={32} className="mb-4 text-primary" /><h2 className="text-2xl font-semibold">{state.settings!.business.name}</h2><p className="mt-3 text-sm leading-relaxed">{t.scope}</p></div><div className="grid gap-5 sm:grid-cols-2"><article className="rounded-2xl border bg-card p-6"><Database size={22} className="mb-4 text-primary" /><h3 className="font-semibold">{t.database}</h3><p className="mt-3 break-all font-mono text-xs leading-relaxed text-muted-foreground">{state.databasePath}</p><Button variant="outline" className="mt-5 h-11 rounded-xl" disabled={busy} onClick={() => void request(async () => { const result = await api.integrityCheck(); if (result.length !== 1 || result[0] !== 'ok') throw new Error(result.join('\n')); }, t.integrityOk)}>{t.integrity}</Button></article><article className="rounded-2xl border bg-card p-6"><Archive size={22} className="mb-4 text-primary" /><h3 className="font-semibold">{t.lastBackup}</h3><p className="mt-3 text-sm text-muted-foreground">{state.lastBackup ? new Intl.DateTimeFormat(draft.language === 'is' ? 'is-IS' : 'en-GB', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Atlantic/Reykjavik' }).format(new Date(state.lastBackup)) : t.none}</p><Button className="mt-5 h-11 rounded-xl" disabled={busy} onClick={() => void request(async () => { const result = await api.backup(); apply(await api.getState()); setNotice({ error: false, message: `${t.backupDone}: ${result.filename}` }); })}>{t.backupNow}</Button></article></div><article className="rounded-2xl border bg-card p-6"><h3 className="font-semibold">{t.installation}</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t.installerHelp}</p></article></div>
      : section === 'audit' ? <div className="space-y-4"><p className="rounded-2xl border bg-card p-5 text-sm leading-relaxed text-muted-foreground">{t.immutableAudit}</p>{state.audit?.map(entry => <details key={entry.id} className="overflow-hidden rounded-2xl border bg-card"><summary className="cursor-pointer p-5"><span className="font-medium">{entry.action}</span><span className="ml-4 text-xs text-muted-foreground">{new Intl.DateTimeFormat(draft.language === 'is' ? 'is-IS' : 'en-GB', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Atlantic/Reykjavik' }).format(new Date(entry.createdAt))} · {entry.actor === state.user!.id ? state.user!.name : entry.actor ?? 'System'}</span></summary><div className="grid gap-4 border-t p-5 sm:grid-cols-2">{(['before', 'after'] as const).map(key => <div key={key}><p className="mb-2 text-xs font-semibold text-primary">{t[key]}</p><pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-background p-4 text-xs">{JSON.stringify(entry[key], (_key, value) => typeof value === 'string' && value.startsWith('data:image/') ? '[logo image]' : value, 2)}</pre></div>)}</div></details>)}{!state.audit?.length && <p className="p-6 text-sm">{t.noAudit}</p>}</div>
      : <fieldset disabled={busy} className="rounded-3xl border bg-card p-6 sm:p-8"><DesktopConfiguration mode={section as DesktopConfigurationMode} settings={draft} onChange={setDraft} api={api} request={request} dirty={dirty} /></fieldset>}
  </section></div></main>;
}
