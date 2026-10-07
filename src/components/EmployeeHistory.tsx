import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspace } from './WorkspaceProvider';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { dateTime, money } from '@/lib/pos';
import { employeeNumber, roleTranslation, employeeError, type Employee, type EmployeeLocation } from '@/lib/employees';
import type { TranslationKey } from '@/lib/i18n';

type AuditEntry = { id: string; action: string; employee_id: string; created_at: string; details: { before?: Record<string, unknown>; after?: Record<string, unknown> } };
const actionLabels: Record<string, TranslationKey> = { 'employee.invite': 'staffAuditInvite', 'employee.update': 'staffAuditUpdate', 'employee.revoke': 'staffAuditRevoke', 'employee.accepted': 'staffAuditAccept', 'employee.email_changed': 'staffEmailChanged' };
export function EmployeeHistory({ employee, employees, locations, onClose }: { employee: Employee; employees: Employee[]; locations: EmployeeLocation[]; onClose: () => void }) {
  const { t, demo } = useWorkspace();
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(!demo);
  const [error, setError] = useState('');
  useEffect(() => {
    if (demo) return;
    let current = true;
    supabase.from('audit_logs').select('id,action,employee_id,created_at,details').eq('entity_id', employee.id).like('action', 'employee.%').order('created_at', { ascending: false }).limit(100).then(result => {
      if (!current) return;
      if (result.error) setError(employeeError(result.error, t));
      else setEntries((result.data || []) as AuditEntry[]);
      setLoading(false);
    });
    return () => { current = false; };
  }, [employee.id, demo, t]);
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-2xl p-6">
    <DialogHeader><DialogTitle>{employee.name}</DialogTitle><DialogDescription>{employeeNumber(employee.number)} · {t(roleTranslation[employee.role])} · {employee.email}</DialogDescription></DialogHeader>
    <div className="grid grid-cols-3 gap-3">{[{key:'transactions' as const,value:employee.sales_count},{key:'totalSales' as const,value:money(employee.sales_total)},{key:'staffLastSale' as const,value:employee.last_sale?dateTime(employee.last_sale):'—'}].map(item => <div key={item.key} className="rounded-xl bg-background p-3"><p className="text-[10px] text-muted-foreground">{t(item.key)}</p><p className="mt-2 break-words text-sm font-semibold">{item.value}</p></div>)}</div>
    <div className="flex flex-wrap gap-4 text-[10px] text-muted-foreground"><span>{t('staffJoined')}: {dateTime(employee.created_at)}</span><span>{t('staffUpdated')}: {dateTime(employee.updated_at)}</span></div>
    <h3 className="mt-2 text-sm font-semibold">{t('staffHistory')}</h3>
    {loading ? <p className="empty-state">{t('loading')}</p> : error ? <p className="text-sm text-destructive">{error}</p> : !entries.length ? <p className="empty-state">{t('staffNoHistory')}</p> : <div className="space-y-3">{entries.map(entry => <div key={entry.id} className="rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-medium">{t(actionLabels[entry.action] || 'staffHistory')}</span><span className="text-[10px] text-muted-foreground">{dateTime(entry.created_at)}</span></div>
      <p className="mt-1 text-[10px] text-muted-foreground">{t('staffActor')}: {employees.find(person => person.id === entry.employee_id)?.name || entry.employee_id}</p>
      {entry.details.before && entry.details.after && <div className="mt-3 space-y-1 border-t pt-3">{(['name','email','phone','role','active','location_ids'] as const).filter(key => JSON.stringify(entry.details.before?.[key]) !== JSON.stringify(entry.details.after?.[key])).map(key => {
        const format = (value: unknown) => key === 'location_ids' && Array.isArray(value) ? value.map(id => locations.find(location => location.id === id)?.name || id).join(', ') : key === 'active' ? t(value ? 'staffActive' : 'staffInactive') : key === 'role' && typeof value === 'string' && value in roleTranslation ? t(roleTranslation[value as keyof typeof roleTranslation]) : String(value ?? '—');
        return <p key={key} className="text-[11px] text-muted-foreground">{t(key === 'role' ? 'staffRole' : key === 'active' ? 'status' : key === 'location_ids' ? 'staffLocations' : key)}: <span>{format(entry.details.before?.[key])}</span> → <span className="font-medium text-foreground">{format(entry.details.after?.[key])}</span></p>;
      })}</div>}
    </div>)}</div>}
  </DialogContent></Dialog>;
}
