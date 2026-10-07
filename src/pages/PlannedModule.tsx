import { useLocation, Link } from 'react-router-dom';
import { Construction, ArrowLeft, ShieldCheck } from 'lucide-react';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { Button } from '@/components/ui/button';
import type { TranslationKey } from '@/lib/i18n';
export default function PlannedModule() {
 const {t}=useWorkspace();const location=useLocation();const key=location.pathname.slice(1) as TranslationKey;
 return <div className="space-y-6"><div><h1 className="page-title">{t(key)}</h1><p className="page-subtitle">{t('notImplemented')}</p></div><section className="panel flex min-h-[420px] flex-col items-center justify-center p-8 text-center"><div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/5 text-primary"><Construction size={37} strokeWidth={1.4}/></div><h2 className="text-xl font-semibold tracking-tight">{t('notImplemented')}</h2><p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">{t('phaseNotice')}</p><Button asChild className="mt-7 rounded-xl"><Link to="/"><ArrowLeft size={15}/>{t('returnStore')}</Link></Button></section></div>;
}
