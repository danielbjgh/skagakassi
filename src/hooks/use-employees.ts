import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { demoEmployeeData, employeeError, type EmployeeData } from '@/lib/employees';
import { toast } from 'sonner';

const empty: EmployeeData = { employees: [], invitations: [], locations: [] };
export function useEmployees() {
  const { demo, workspace, canManageEmployees, setAuthOpen, refresh, t } = useWorkspace();
  const [data, setData] = useState<EmployeeData>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const reload = useCallback(async () => {
    const request = ++sequence.current;
    setError('');
    if (demo) { setData(demoEmployeeData); setLoading(false); return; }
    if (!workspace || !canManageEmployees) { setData(empty); setLoading(false); return; }
    setLoading(true);
    const result = await supabase.rpc('pos_staff_data');
    if (request !== sequence.current) return;
    if (result.error) { setError(employeeError(result.error, t)); setData(empty); }
    else setData(result.data as EmployeeData);
    setLoading(false);
  }, [demo, workspace?.id, canManageEmployees, t]);
  useEffect(() => { reload(); return () => { sequence.current++; }; }, [reload]);
  const mutate = async (action: 'invite' | 'update' | 'revoke', payload: Record<string, unknown>) => {
    if (demo) { setAuthOpen(true); throw new Error(t('staffSignIn')); }
    const result = await supabase.rpc('pos_staff_manage', { action, payload });
    if (result.error) throw new Error(employeeError(result.error, t));
    await reload();
    await refresh();
    toast.success(t('saved'));
    return result.data as string;
  };
  return { ...data, loading, error, reload, mutate };
}
