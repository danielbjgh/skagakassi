import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { icelandicAuth } from '@/lib/i18n';
import { Auth } from '@supabase/auth-ui-react';
import { ThemeSupa } from '@supabase/auth-ui-shared';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspace } from './WorkspaceProvider';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Store, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

export function AuthDialog() {
  const { authOpen, setAuthOpen, t, language, session, workspace, employee, pendingInvitations, loading, refresh, recovery } = useWorkspace();
  const navigate = useNavigate();
  const [businessName, setBusinessName] = useState('Norður Verslun');
  const [busy, setBusy] = useState(false);
  const setup = !!session && !workspace && !employee && !loading && !recovery;
  const awaiting = setup && pendingInvitations.length > 0;
  const create = async () => {
    setBusy(true);
    try {
      const { error } = await supabase.rpc('pos_setup', { business_name: businessName });
      if (error) throw error;
      await refresh();
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open={authOpen || setup} onOpenChange={open => { if (!setup) setAuthOpen(open); }}>
      <DialogContent className="max-w-md rounded-2xl p-8">
        <DialogHeader>
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Store size={25}/></div>
          <DialogTitle className="text-2xl tracking-tight">{t(awaiting ? 'staffAwaiting' : setup ? 'startStore' : 'welcome')}</DialogTitle>
          <DialogDescription>{t(awaiting ? 'staffJoinHelp' : setup ? 'setupSub' : 'authSub')}</DialogDescription>
        </DialogHeader>
        {setup ? (
          <div className="space-y-4">
            {awaiting ? pendingInvitations.map(invite => (
              <button key={invite.id} className="flex w-full items-center justify-between rounded-xl border bg-primary/5 p-4 text-left text-sm font-medium text-primary" onClick={() => navigate('/join/' + invite.id)}>
                {invite.name}<ArrowRight size={16}/>
              </button>
            )) : <>
              <label className="field-label">{t('storeName')}<Input className="mt-2" value={businessName} onChange={e => setBusinessName(e.target.value)} maxLength={120}/></label>
              <Button className="h-11 w-full rounded-xl" onClick={create} disabled={busy || businessName.trim().length < 2}>{busy ? t('loading') : t('startStore')}<ArrowRight size={16}/></Button>
            </>}
            <Button variant="ghost" className="w-full" onClick={() => supabase.auth.signOut()}>{t('signOut')}</Button>
          </div>
        ) : (
          <Auth
            supabaseClient={supabase}
            providers={[]}
            redirectTo={new URL('/auth/callback', window.location.origin).href}
            localization={language === 'is' ? icelandicAuth : undefined}
            appearance={{ theme: ThemeSupa, variables: { default: {
              colors: { brand: '#087F8C', brandAccent: '#066b76', inputBorder: '#e2e8e7', inputText: '#243936' },
              radii: { borderRadiusButton: '10px', inputBorderRadius: '10px' },
              fonts: { bodyFontFamily: 'inherit', buttonFontFamily: 'inherit', inputFontFamily: 'inherit' },
            } } }}
            theme="light"
          />
        )}
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t('onlineNotice')}</p>
      </DialogContent>
    </Dialog>
  );
}
