import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { Brand } from '@/components/WorkspaceLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
export default function AuthCallback() {
 const {t,recovery,session,loading}=useWorkspace();const navigate=useNavigate();const [password,setPassword]=useState('');const [busy,setBusy]=useState(false);const [failed,setFailed]=useState(false);
 const invite = new URLSearchParams(window.location.search).get('invite');
 const destination = invite && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(invite) ? '/join/' + invite : '/';
 const hashRecovery=new URLSearchParams(window.location.hash.slice(1)).get('type')==='recovery';const isRecovery=recovery||hashRecovery;
 useEffect(()=>{if(loading)return;if(session&&!isRecovery)navigate(destination,{replace:true});else if(!session)setFailed(true);},[session,loading,isRecovery,navigate,destination]);
 const reset=async()=>{if(!session)return;setBusy(true);const {error}=await supabase.auth.updateUser({password});setBusy(false);if(error)toast.error(error.message);else{toast.success(t('saved'));window.location.assign('/');}};
 return <div className="flex min-h-screen items-center justify-center bg-background p-6"><div className="panel w-full max-w-md p-8"><Brand/><h1 className="mt-8 text-2xl font-semibold">{t(isRecovery?'resetPassword':'welcome')}</h1>{isRecovery&&session?<form onSubmit={e=>{e.preventDefault();reset();}} className="mt-5 space-y-5"><p className="text-sm text-muted-foreground">{t('resetSub')}</p><Input type="password" minLength={12} required value={password} onChange={e=>setPassword(e.target.value)} placeholder={t('password')}/><Button className="h-11 w-full rounded-xl" disabled={busy}>{t('resetPassword')}</Button></form>:<div className="mt-5"><p className="text-sm text-muted-foreground">{failed?t('recoveryError'):t('loading')}</p>{failed&&<Button className="mt-5 rounded-xl" onClick={()=>navigate('/')}>{t('returnStore')}</Button>}</div>}</div></div>;
}
