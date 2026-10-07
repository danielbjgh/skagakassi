import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { demoCustomers, demoMovements, demoProducts, demoSales } from '@/lib/demo';
import { translations, type Language, type TranslationKey } from '@/lib/i18n';
import type { Customer, Movement, Product, Sale, SaleLine, Workspace } from '@/lib/pos';
import { toast } from 'sonner';
import type { EmployeeIdentity } from '@/lib/employees';

type Store = { language: Language; setLanguage: (l: Language) => void; t: (k: TranslationKey) => string; session: Session | null; workspace: Workspace | null; demo: boolean; loading: boolean; dataError: string; canManage: boolean; employee: EmployeeIdentity | null; pendingInvitations: {id:string;name:string}[]; canManageEmployees: boolean; products: Product[]; sales: Sale[]; customers: Customer[]; movements: Movement[]; refunds: {sale_id:string;amount:number;tax:number;created_at:string;resellable:boolean}[]; refresh: () => Promise<void>; manage: (action: string, payload: Record<string, unknown>) => Promise<string>; authOpen: boolean; setAuthOpen: (v: boolean) => void; recovery: boolean; };
const Context = createContext<Store | null>(null);
export const useWorkspace = () => { const value = useContext(Context); if (!value) throw new Error('Workspace provider missing'); return value; };
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>((localStorage.getItem('nordur-language') as Language) === 'is' ? 'is' : 'en');
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState('');
  const [canManage, setCanManage] = useState(true);
  const [employee, setEmployee] = useState<EmployeeIdentity | null>(null);
  const [pendingInvitations, setPendingInvitations] = useState<{id:string;name:string}[]>([]);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [products, setProducts] = useState<Product[]>(demoProducts);
  const [sales, setSales] = useState<Sale[]>(demoSales);
  const [customers, setCustomers] = useState<Customer[]>(demoCustomers);
  const [movements, setMovements] = useState<Movement[]>(demoMovements);
  const [refunds, setRefunds] = useState<{sale_id:string;amount:number;tax:number;created_at:string;resellable:boolean}[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const generation = useRef(0);
  const t = useCallback((k: TranslationKey) => translations[k][language === 'is' ? 1 : 0], [language]);
  const setLanguage = (l: Language) => { localStorage.setItem('nordur-language', l); setLanguageState(l); };
  const refresh = useCallback(async () => {
    const request = ++generation.current;
    setDataError('');
    const { data: { session: current } } = await supabase.auth.getSession();
    if (request !== generation.current) return;
    if (!current) { setEmployee(null); setPendingInvitations([]); setCanManage(true); setWorkspace(null); setProducts(demoProducts); setSales(demoSales); setCustomers(demoCustomers); setMovements(demoMovements); setRefunds([]); return; }
    const queries = await Promise.all([supabase.from('workspaces').select('*'), supabase.from('pos_products').select('*').order('name'), supabase.from('inventory').select('*'), supabase.from('pos_sales').select('*').order('created_at', { ascending: false }), supabase.from('pos_sale_lines').select('*'), supabase.from('customers').select('*').order('name'), supabase.from('inventory_movements').select('*').order('created_at', { ascending: false }).limit(100), supabase.from('refunds').select('*'), supabase.rpc('pos_can_manage'), supabase.rpc('pos_identity')]);
    if (request !== generation.current) return;
    const error = queries.find(q => q.error)?.error; if (error) { setDataError(error.message); throw new Error(error.message); }
    setWorkspace(queries[0].data?.[0] ?? null);
    setCanManage(!!queries[8].data);
    const identity = queries[9].data as {employee: EmployeeIdentity | null; invitations: {id:string;name:string}[]; location_id: string | null};
    setEmployee(identity.employee); setPendingInvitations(identity.invitations);
    const inv = queries[2].data ?? [];
    setProducts((queries[1].data ?? []).map(p => ({ ...p, stock: inv.filter(i => i.product_id === p.id && i.location_id === identity.location_id).reduce((sum, i) => sum + i.quantity, 0) })) as Product[]);
    const lines = (queries[4].data ?? []) as SaleLine[];
    setSales((queries[3].data ?? []).map(s => ({ ...s, lines: lines.filter(l => l.sale_id === s.id) })) as Sale[]);
    setRefunds(queries[7].data ?? []); setCustomers((queries[5].data ?? []) as Customer[]); setMovements((queries[6].data ?? []) as Movement[]);
  }, []);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'SIGNED_OUT') setLoading(true);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') { setRecovery(false); setWorkspace(null); }
      if (next) setAuthOpen(false);
      setTimeout(() => { const request = generation.current + 1; refresh().catch(e => { if (request === generation.current) { setDataError(e.message); toast.error(e.message); } }).finally(() => { if (request === generation.current) setLoading(false); }); }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [refresh]);
  const manage = async (action: string, payload: Record<string, unknown>) => {
    if (!session || !workspace) { setAuthOpen(true); throw new Error(t('signInRequired')); }
    const { data, error } = await supabase.rpc('pos_manage', { action, payload });
    if (error) throw new Error(error.message);
    await refresh(); toast.success(t('saved')); return data as string;
  };
  return <Context.Provider value={{ language, setLanguage, t, session, workspace, demo: !session, loading, dataError, canManage, employee, pendingInvitations, canManageEmployees: !session || !!(employee?.active && ['Owner','Administrator'].includes(employee.role)), products, sales, customers, movements, refunds, refresh, manage, authOpen, setAuthOpen, recovery }}>{children}</Context.Provider>;
}
