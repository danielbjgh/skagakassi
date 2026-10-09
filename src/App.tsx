import { useEffect } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { WorkspaceProvider, useWorkspace } from '@/components/WorkspaceProvider';
import { WorkspaceLayout } from '@/components/WorkspaceLayout';
import Index from '@/pages/Index';
import POS from '@/pages/POS';
import Catalog from '@/pages/Catalog';
import Sales from '@/pages/Sales';
import Customers from '@/pages/Customers';
import Employees from '@/pages/Employees';
import JoinEmployee from '@/pages/JoinEmployee';
import Reports from '@/pages/Reports';
import Settings from '@/pages/Settings';
import Suppliers from '@/pages/Suppliers';
import Expenses from '@/pages/Expenses';
import PlannedModule from '@/pages/PlannedModule';
import AuthCallback from '@/pages/AuthCallback';
import NotFound from '@/pages/NotFound';
function KeyboardNavigation() {
 const navigate=useNavigate();const {recovery}=useWorkspace();
 useEffect(()=>{if(recovery)navigate('/auth/callback');},[recovery,navigate]);
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==='F2'){e.preventDefault();navigate('/pos');}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);},[navigate]);return null;
}
const wrap=(page:React.ReactNode)=><WorkspaceLayout>{page}</WorkspaceLayout>;
export default function App() {
 useEffect(()=>{document.documentElement.classList.toggle('dark',localStorage.getItem('nordur-dark')==='true');document.title='Skaga Kassi · Your store, in good hands';},[]);
 return <TooltipProvider><BrowserRouter><WorkspaceProvider><KeyboardNavigation/><Routes>
 <Route path="/" element={wrap(<Index/>)}/><Route path="/pos" element={wrap(<POS/>)}/><Route path="/products" element={wrap(<Catalog/>)}/><Route path="/inventory" element={wrap(<Catalog inventory/>)}/><Route path="/sales" element={wrap(<Sales/>)}/><Route path="/customers" element={wrap(<Customers/>)}/><Route path="/reports" element={wrap(<Reports/>)}/><Route path="/settings" element={wrap(<Settings/>)}/>
 <Route path="/employees" element={wrap(<Employees/>)}/><Route path="/join/:inviteId" element={<JoinEmployee/>}/>
 <Route path="/suppliers" element={wrap(<Suppliers/>)}/>
 <Route path="/expenses" element={wrap(<Expenses/>)}/>
 {['purchasing','registers'].map(path=><Route key={path} path={'/'+path} element={wrap(<PlannedModule/>)}/>)}
 <Route path="/auth/callback" element={<AuthCallback/>}/><Route path="/reset-password" element={<AuthCallback/>}/><Route path="*" element={<NotFound/>}/>
 </Routes><Toaster richColors position="bottom-right"/></WorkspaceProvider></BrowserRouter></TooltipProvider>;
}
