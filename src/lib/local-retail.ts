export interface LocalProduct { id: string; sku: string; barcode: string; name: string; price: number; cost: number; taxCode: 'standard' | 'reduced' | 'zero' | 'exempt'; rate: number; exempt: boolean; stock: number; active: boolean; version: number }
export interface LocalSupplier { id: string; name: string; email: string; phone: string; address: string; reference: string; active: boolean; version: number }
export interface LocalRegister { id: string; name: string; code: string }
export interface LocalShift { id: string; registerId: string; openedAt: string; opening: number; expected: number; closedAt: string | null; counted: number | null; difference: number | null; reason: string | null }
export interface LocalCashEntry { id: string; shiftId: string; amount: number; kind: string; reason: string; createdAt: string }
export interface LocalSaleLine { productId: string; name: string; sku: string; quantity: number; price: number; cost: number; rate: number; exempt: boolean; gross: number; vat: number; net: number }
export interface LocalSale { correctionOf: string | null; id: string; number: string; shiftId: string; registerId: string; createdAt: string; gross: number; vat: number; net: number; method: 'cash' | 'manual_card'; paid: number; change: number; receipt: { business: { name: string; address: string; kennitala: string; phone: string; email: string; website: string }; receipt: { header: string; footer: string; logo: string }; cashier: string; register: string }; lines: LocalSaleLine[]; reversal: { id: string; number: string; reason: string; createdAt: string; shiftId: string } | null }
export interface LocalPurchaseLine { id: string; productId: string; name: string; sku: string; quantity: number; received: number; cost: number; rate: number; exempt: boolean; gross: number; vat: number }
export interface LocalPurchase { id: string; number: string; supplier: LocalSupplier; createdAt: string; gross: number; vat: number; cancelled: boolean; lines: LocalPurchaseLine[] }
export interface LocalExpense { id: string; number: string; description: string; supplier: LocalSupplier | null; category: string; gross: number; vat: number; rate: number; exempt: boolean; method: 'cash' | 'manual_bank'; createdAt: string; reversed: boolean }
export interface LocalRetailData { products: LocalProduct[]; suppliers: LocalSupplier[]; registers: LocalRegister[]; shifts: LocalShift[]; cash: LocalCashEntry[]; sales: LocalSale[]; purchases: LocalPurchase[]; expenses: LocalExpense[] }
export type LocalRetailCommand =
  | { type: 'list' }
  | { type: 'product.save'; id?: string; version?: number; sku: string; barcode: string; name: string; price: number; cost: number; taxCode: LocalProduct['taxCode']; active: boolean }
  | { type: 'stock.adjust'; productId: string; quantity: number; reason: string; key: string }
  | { type: 'register.create'; name: string; key: string }
  | { type: 'shift.open'; registerId: string; opening: number; key: string }
  | { type: 'shift.close'; shiftId: string; counted: number; reason: string; key: string }
  | { type: 'cash.record'; shiftId: string; amount: number; reason: string; key: string }
  | { type: 'sale.checkout'; correctionOf?: string; shiftId: string; lines: { productId: string; quantity: number; version: number }[]; expectedTotal: number; expectedVat: number; method: 'cash' | 'manual_card'; paid: number; manualConfirmed: boolean; key: string }
  | { type: 'sale.void'; saleId: string; shiftId: string; reason: string; key: string }
  | { type: 'supplier.save'; id?: string; version?: number; name: string; email: string; phone: string; address: string; reference: string; active: boolean }
  | { type: 'purchase.create'; supplierId: string; lines: { productId: string; quantity: number; cost: number }[]; key: string }
  | { type: 'purchase.receive'; purchaseId: string; lines: { lineId: string; quantity: number }[]; key: string }
  | { type: 'purchase.cancel'; purchaseId: string; reason: string; key: string }
  | { type: 'expense.record'; description: string; supplierId?: string; category: string; gross: number; taxCode: LocalProduct['taxCode']; method: 'cash' | 'manual_bank'; shiftId?: string; key: string }
  | { type: 'expense.void'; expenseId: string; shiftId?: string; reason: string; key: string };
export interface LocalRetailResult { data: LocalRetailData; documentId?: string }
