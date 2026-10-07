import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Auth } from '@supabase/auth-ui-react';
import { ThemeSupa } from '@supabase/auth-ui-shared';
import { ArrowRight, ShieldCheck, Globe2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { icelandicAuth } from '@/lib/i18n';
import { employeeError } from '@/lib/employees';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { Brand } from '@/components/WorkspaceLayout';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function JoinEmployee() {
  const { inviteId = '' } = useParams();
  const { t, language, setLanguage, session, loading, refresh } = useWorkspace();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(inviteId);
  const accept = async () => {
    if (busy || !validId) return;
    setBusy(true); setError('');
    try {
      const result = await supabase.rpc('pos_staff_accept', { invite_id: inviteId });
      if (result.error) throw result.error;
      await refresh();
      toast.success(t('staffJoinSuccess'));
      navigate('/', { replace: true });
    } catch (failure) { setError(employeeError(failure as {message:string}, t)); }
    finally { setBusy(false); }
  };
  const callback = new URL('/auth/callback', window.location.origin);
  callback.searchParams.set('invite', inviteId);
  return <div className="flex min-h-screen items-center justify-center bg-background p-5">
    <div className="panel w-full max-w-md p-7 sm:p-9">
      <div className="flex items-center justify-between"><Brand/><button className="flex items-center gap-1.5 text-xs text-muted-foreground" onClick={() => setLanguage(language === 'is' ? 'en' : 'is')}><Globe2 size={15}/>{language==='is'?'IS':'EN'}</button></div>
      <div className="mb-5 mt-8 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/8 text-primary"><ShieldCheck size={25}/></div>
      <h1 className="text-2xl font-semibold tracking-tight">{t('staffJoinTitle')}</h1>
      <p className="mb-6 mt-3 text-sm leading-relaxed text-muted-foreground">{t('staffJoinHelp')}</p>
      {!validId ? <p className="rounded-xl bg-destructive/5 p-4 text-sm text-destructive">{t('staffInviteUnavailable')}</p> : loading ? <p className="py-8 text-sm text-muted-foreground">{t('loading')}</p> : session ? <div className="space-y-4">
        <div className="rounded-xl border bg-background p-4"><p className="text-[11px] text-muted-foreground">{t('email')}</p><p className="mt-1 break-all text-sm font-medium">{session.user.email}</p></div>
        {error && <p role="alert" className="rounded-xl bg-destructive/5 p-4 text-xs leading-relaxed text-destructive">{error}</p>}
        <Button disabled={busy} className="h-12 w-full rounded-xl" onClick={accept}>{busy?t('loading'):t('staffAccept')}<ArrowRight size={16}/></Button>
        <Button variant="outline" disabled={busy} className="h-10 w-full rounded-xl" onClick={async () => { await supabase.auth.signOut(); setError(''); }}>{t('staffChangeAccount')}</Button>
      </div> : <Auth supabaseClient={supabase} providers={[]} redirectTo={callback.href} localization={language==='is'?icelandicAuth:undefined} appearance={{theme:ThemeSupa,variables:{default:{colors:{brand:'#087F8C',brandAccent:'#066b76'},radii:{borderRadiusButton:'12px',inputBorderRadius:'10px'}}}}} theme="light"/>}
      <Button variant="ghost" className="mt-5 w-full text-xs text-muted-foreground" onClick={() => navigate('/')}>{t('returnStore')}</Button>
      <p className="mt-4 text-[10px] leading-relaxed text-muted-foreground">{t('onlineNotice')}</p>
    </div>
  </div>;
}
