import type { TranslationKey } from './i18n';

export const employeeRoles = ['Owner', 'Administrator', 'Manager', 'Cashier', 'Inventory Manager'] as const;
export type EmployeeRole = typeof employeeRoles[number];
export type EmployeeIdentity = { id: string; name: string; role: EmployeeRole; active: boolean; workspace_id: string };
export type Employee = EmployeeIdentity & {
  email: string; phone: string; number: number; created_at: string; updated_at: string;
  location_ids: string[]; sales_count: number; sales_total: number; last_sale: string | null;
};
export type EmployeeInvitation = {
  id: string; name: string; email: string; phone: string; role: Exclude<EmployeeRole, 'Owner'>;
  status: 'pending' | 'accepted' | 'revoked' | 'expired'; created_at: string; expires_at: string; location_ids: string[];
};
export type EmployeeLocation = { id: string; name: string; code: string };
export type EmployeeData = { employees: Employee[]; invitations: EmployeeInvitation[]; locations: EmployeeLocation[] };
export type EmployeeForm = { name: string; email: string; phone: string; role: EmployeeRole; active: boolean; location_ids: string[] };
export const roleTranslation: Record<EmployeeRole, TranslationKey> = {
  Owner: 'roleOwner', Administrator: 'roleAdmin', Manager: 'roleManager', Cashier: 'roleCashier', 'Inventory Manager': 'roleInventory',
};
export const roleDescription: Record<EmployeeRole, TranslationKey> = {
  Owner: 'roleOwnerHelp', Administrator: 'roleAdminHelp', Manager: 'roleManagerHelp', Cashier: 'roleCashierHelp', 'Inventory Manager': 'roleInventoryHelp',
};
export const employeeNumber = (number: number) => `EMP-${String(number).padStart(6, '0')}`;
export function employeeError(error: { message?: string; code?: string }, t: (key: TranslationKey) => string) {
  const codes: Record<string, TranslationKey> = {
    EMP_FORBIDDEN: 'staffForbidden', EMP_INVALID: 'staffInvalid', EMP_LOCATION: 'staffInvalidLocation',
    EMP_OWNER: 'staffOwnerProtected', EMP_SELF: 'staffSelfProtected', EMP_NOT_FOUND: 'staffNotFound',
    EMP_DUPLICATE: 'staffDuplicateInvite', EMP_EXISTS: 'staffAlreadyExists', EMP_LOGIN: 'staffLoginNeeded',
    EMP_VERIFY_EMAIL: 'staffVerifyEmail', EMP_EMAIL_MISMATCH: 'staffEmailMismatch',
    EMP_INVITE_UNAVAILABLE: 'staffInviteUnavailable', EMP_ACCOUNT_ASSIGNED: 'staffAccountAssigned',
  };
  const match = Object.keys(codes).find(code => error.message?.includes(code));
  return t(match ? codes[match] : error.code === '23505' ? 'staffDuplicateInvite' : 'staffRequestFailed');
}
export const demoEmployeeData: EmployeeData = {
  locations: [{ id: 'demo-location', name: 'Reykjavík', code: 'RVK' }],
  invitations: [],
  employees: [
    { id: 'demo-owner', workspace_id: 'demo', name: 'Anna Jónsdóttir', email: 'anna@example.com', phone: '', number: 1, role: 'Owner', active: true, location_ids: ['demo-location'], sales_count: 0, sales_total: 0, last_sale: null, created_at: '2026-01-01T10:00:00Z', updated_at: '2026-01-01T10:00:00Z' },
    { id: 'demo-cashier', workspace_id: 'demo', name: 'Ólafur Þórsson', email: 'olafur@example.com', phone: '', number: 2, role: 'Cashier', active: true, location_ids: ['demo-location'], sales_count: 0, sales_total: 0, last_sale: null, created_at: '2026-01-01T10:00:00Z', updated_at: '2026-01-01T10:00:00Z' },
    { id: 'demo-inventory', workspace_id: 'demo', name: 'Þóra Ævarsdóttir', email: 'thora@example.com', phone: '', number: 3, role: 'Inventory Manager', active: false, location_ids: ['demo-location'], sales_count: 0, sales_total: 0, last_sale: null, created_at: '2026-01-01T10:00:00Z', updated_at: '2026-01-01T10:00:00Z' },
  ],
};
