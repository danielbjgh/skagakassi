import { useState } from 'react';
import { ShieldCheck, MapPin, UserRound } from 'lucide-react';
import { useWorkspace } from './WorkspaceProvider';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from './ui/alert-dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Checkbox } from './ui/checkbox';
import { Switch } from './ui/switch';
import { employeeRoles, roleTranslation, roleDescription, type Employee, type EmployeeForm, type EmployeeLocation, type EmployeeRole } from '@/lib/employees';

export function EmployeeEditor({ employee, locations, busy, onClose, onSave }: {
  employee: Employee | null; locations: EmployeeLocation[]; busy: boolean;
  onClose: () => void; onSave: (form: EmployeeForm) => Promise<void>;
}) {
  const { t, session } = useWorkspace();
  const [form, setForm] = useState<EmployeeForm>({
    name: employee?.name || '', email: employee?.email || '', phone: employee?.phone || '',
    role: employee?.role || 'Cashier', active: employee?.active ?? true,
    location_ids: employee?.location_ids || (locations[0] ? [locations[0].id] : []),
  });
  const [confirm, setConfirm] = useState(false);
  const protectedRole = employee?.role === 'Owner' || employee?.id === session?.user.id;
  const submit = () => {
    const changedLocations = employee && [...employee.location_ids].sort().join() !== [...form.location_ids].sort().join();
    if (employee && (employee.active !== form.active || employee.role !== form.role || changedLocations)) setConfirm(true);
    else onSave(form);
  };
  return <>
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl p-6 sm:p-7">
        <DialogHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><UserRound size={23}/></div>
          <DialogTitle>{t(employee ? 'staffEdit' : 'staffInvite')}</DialogTitle>
          <DialogDescription>{t(employee ? 'safeHistory' : 'staffInviteHelp')}</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={event => { event.preventDefault(); submit(); }}>
          <fieldset disabled={busy} className="space-y-5">
            <label className="field-label block">{t('staffName')}<Input autoFocus required minLength={2} maxLength={120} className="mt-2 h-11" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="field-label">{t('email')}<Input required type="email" maxLength={254} readOnly={!!employee} className={`mt-2 h-11 ${employee ? 'bg-muted text-muted-foreground' : ''}`} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}/></label>
              <label className="field-label">{t('phone')}<Input type="tel" maxLength={40} className="mt-2 h-11" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })}/></label>
            </div>
            {employee && <p className="text-[11px] leading-relaxed text-muted-foreground">{t('staffEmailReadOnly')}</p>}
            <label className="field-label block">{t('staffRole')}
              <select className="filter-select mt-2 w-full" value={form.role} disabled={protectedRole} onChange={e => setForm({ ...form, role: e.target.value as EmployeeRole })}>
                {employeeRoles.filter(role => role !== 'Owner' || employee?.role === 'Owner').map(role => <option key={role} value={role}>{t(roleTranslation[role])}</option>)}
              </select>
            </label>
            <div className="flex items-start gap-2.5 rounded-xl bg-primary/5 p-3.5"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-primary"/><p className="text-[11px] leading-relaxed text-muted-foreground">{t(roleDescription[form.role])}</p></div>
            <div><p className="field-label flex items-center gap-2"><MapPin size={14}/>{t('staffLocations')}</p>
              <div className="mt-3 space-y-2">{locations.map(location => <label key={location.id} className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-xs">
                <Checkbox checked={form.location_ids.includes(location.id)} onCheckedChange={checked => setForm({ ...form, location_ids: checked ? [...form.location_ids, location.id] : form.location_ids.filter(id => id !== location.id) })}/>
                <span className="flex-1 font-medium">{location.name}</span><span className="text-muted-foreground">{location.code}</span>
              </label>)}</div>
            </div>
            {employee && <div className="flex items-center justify-between rounded-xl border p-4"><div><p className="text-xs font-medium">{t('staffActive')}</p>{protectedRole && <p className="mt-1 text-[10px] text-muted-foreground">{t(employee.role === 'Owner' ? 'staffOwnerNote' : 'staffSelfProtected')}</p>}</div><Switch checked={form.active} disabled={protectedRole} onCheckedChange={active => setForm({ ...form, active })}/></div>}
            <p className="text-[10px] leading-relaxed text-muted-foreground">{t('staffLocationNotice')}</p>
          </fieldset>
          <div className="flex gap-2 border-t pt-4"><Button variant="outline" className="h-11 flex-1 rounded-xl" type="button" disabled={busy} onClick={onClose}>{t('cancel')}</Button><Button className="h-11 flex-1 rounded-xl" type="submit" disabled={busy || form.name.trim().length < 2 || !form.location_ids.length}>{busy ? t('loading') : t(employee ? 'save' : 'staffInvite')}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
    <AlertDialog open={confirm} onOpenChange={open => { if (!busy) setConfirm(open); }}>
      <AlertDialogContent className="rounded-2xl bg-card">
        <AlertDialogHeader><AlertDialogTitle>{t('staffDeactivateConfirm')}</AlertDialogTitle><AlertDialogDescription>{t('staffDeactivateHelp')}</AlertDialogDescription></AlertDialogHeader>
        <div className="rounded-xl border p-4 text-sm"><p className="font-medium">{form.name}</p><p className="mt-2 text-xs text-muted-foreground">{t(roleTranslation[employee?.role || 'Cashier'])} → {t(roleTranslation[form.role])}</p><p className="mt-1 text-xs text-muted-foreground">{t(employee?.active ? 'staffActive' : 'staffInactive')} → {t(form.active ? 'staffActive' : 'staffInactive')}</p></div>
        <AlertDialogFooter><AlertDialogCancel disabled={busy} className="rounded-xl">{t('cancel')}</AlertDialogCancel><AlertDialogAction disabled={busy} className="rounded-xl" onClick={async event => { event.preventDefault(); await onSave(form); setConfirm(false); }}>{busy ? t('loading') : t('save')}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}
