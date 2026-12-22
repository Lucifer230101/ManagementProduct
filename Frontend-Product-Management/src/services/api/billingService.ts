import { getUserData } from '../api';
import { computeBillTotals, derivePaymentStatus, DraftCartItem } from '@/lib/billingMath';
import { roundCurrency } from '@/lib/utils';
import type {
  DiscountType,
  Invoice,
  InvoicePaymentRecord,
  PaymentMethod,
  PaymentSplitBreakdown,
  PaymentStatus,
} from '@/types';

export interface CreateInvoicePayload {
  customerId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  customerAddress?: string | null;
  items: DraftCartItem[];
  billDiscountType: DiscountType;
  billDiscountValue: number;
  taxInclusive: boolean;
  paymentStatusChoice: PaymentStatus;
  amountPaidNow: number;
  paymentMethod: PaymentMethod;
  splitBreakdown?: PaymentSplitBreakdown;
  paymentReference?: string;
  notes?: string;
  cashierName: string;
}

export interface RecordPaymentPayload {
  amount: number;
  method: PaymentMethod;
  splitBreakdown?: PaymentSplitBreakdown;
  reference?: string;
  note?: string;
  recordedBy: string;
}

function getShopId(): string {
  const user = getUserData<{ shopId?: string }>();
  return user?.shopId || 'default_shop';
}

function storageKey(): string {
  return `pm_phase2_invoices_${getShopId()}`;
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function readInvoices(): Invoice[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(storageKey());
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeInvoices(items: Invoice[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(storageKey(), JSON.stringify(items));
}

function nextInvoiceNumber(existing: Invoice[]): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const datePart = `${y}${m}${d}`;
  const prefix = `INV-${datePart}-`;
  const todaysCount = existing.filter((inv) => inv.invoiceNumber.startsWith(prefix)).length;
  return `${prefix}${String(todaysCount + 1).padStart(4, '0')}`;
}

function validateSplitIfNeeded(
  amount: number,
  method: PaymentMethod,
  splitBreakdown?: PaymentSplitBreakdown
): void {
  if (method !== 'split' || amount <= 0) return;
  const cash = Number(splitBreakdown?.cash) || 0;
  const upi = Number(splitBreakdown?.upi) || 0;
  const card = Number(splitBreakdown?.card) || 0;
  if (cash < 0 || upi < 0 || card < 0) {
    throw new Error('Split payment amounts cannot be negative.');
  }
  const sum = roundCurrency(cash + upi + card);
  if (Math.abs(sum - roundCurrency(amount)) > 0.01) {
    throw new Error(
      `Split payment total (${sum.toFixed(2)}) must equal amount paid (${amount.toFixed(2)}).`
    );
  }
}

export const billingService = {
  getInvoices: async (filters?: {
    search?: string;
    status?: PaymentStatus | 'all';
    customerId?: string;
  }): Promise<Invoice[]> => {
    let items = readInvoices().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    if (filters?.status && filters.status !== 'all') {
      items = items.filter((inv) => inv.paymentStatus === filters.status);
    }

    if (filters?.customerId) {
      items = items.filter((inv) => inv.customerId === filters.customerId);
    }

    const q = filters?.search?.trim().toLowerCase() || '';
    if (q) {
      items = items.filter(
        (inv) =>
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q) ||
          (inv.customerPhone || '').toLowerCase().includes(q)
      );
    }

    return items;
  },

  getInvoiceById: async (id: string): Promise<Invoice | null> => {
    return readInvoices().find((inv) => inv.id === id) || null;
  },

  createInvoice: async (payload: CreateInvoicePayload): Promise<Invoice> => {
    if (!payload.items.length) {
      throw new Error('Add at least one item to finalize an invoice.');
    }

    const totals = computeBillTotals(
      payload.items,
      payload.billDiscountType,
      payload.billDiscountValue,
      payload.taxInclusive
    );

    let paidAmount = 0;
    if (payload.paymentStatusChoice === 'paid') {
      paidAmount = totals.grandTotal;
    } else if (payload.paymentStatusChoice === 'partial') {
      paidAmount = roundCurrency(Number(payload.amountPaidNow) || 0);
      if (paidAmount <= 0 || paidAmount >= totals.grandTotal) {
        throw new Error(
          'Partial payment must be greater than 0 and less than the Grand Total.'
        );
      }
    } else {
      paidAmount = 0;
    }

    validateSplitIfNeeded(paidAmount, payload.paymentMethod, payload.splitBreakdown);

    const existing = readInvoices();
    const invoiceId = generateId('inv');
    const now = new Date().toISOString();

    const payments: InvoicePaymentRecord[] =
      paidAmount > 0
        ? [
            {
              id: generateId('pay'),
              invoiceId,
              amount: paidAmount,
              method: payload.paymentMethod,
              splitBreakdown:
                payload.paymentMethod === 'split' ? payload.splitBreakdown : undefined,
              reference: payload.paymentReference?.trim() || undefined,
              note: 'Initial invoice payment',
              recordedBy: payload.cashierName || 'Staff',
              recordedAt: now,
            },
          ]
        : [];

    const balanceDue = roundCurrency(Math.max(0, totals.grandTotal - paidAmount));
    const paymentStatus = derivePaymentStatus(totals.grandTotal, paidAmount);

    const invoice: Invoice = {
      id: invoiceId,
      invoiceNumber: nextInvoiceNumber(existing),
      shopId: getShopId(),
      customerId: payload.customerId ?? null,
      customerName: payload.customerName.trim() || 'Walk-in Customer',
      customerPhone: payload.customerPhone?.trim() || null,
      customerAddress: payload.customerAddress?.trim() || null,
      items: totals.items,
      subtotal: totals.subtotal,
      itemDiscountTotal: totals.itemDiscountTotal,
      billDiscountType: payload.billDiscountType,
      billDiscountValue: payload.billDiscountValue,
      billDiscountAmount: totals.billDiscountAmount,
      taxTotal: totals.taxTotal,
      taxInclusive: payload.taxInclusive,
      grandTotal: totals.grandTotal,
      amountPaid: paidAmount,
      balanceDue,
      paymentStatus,
      payments,
      notes: payload.notes?.trim() || undefined,
      cashierName: payload.cashierName || 'Staff',
      isImmutable: true,
      createdAt: now,
    };

    writeInvoices([invoice, ...existing]);
    return invoice;
  },

  recordPayment: async (
    invoiceId: string,
    payload: RecordPaymentPayload
  ): Promise<Invoice> => {
    const existing = readInvoices();
    const idx = existing.findIndex((inv) => inv.id === invoiceId);
    if (idx < 0) throw new Error('Invoice not found.');

    const inv = existing[idx];
    if (inv.balanceDue <= 0) {
      throw new Error('This invoice is already fully paid.');
    }

    const amount = roundCurrency(Number(payload.amount) || 0);
    if (amount <= 0) {
      throw new Error('Payment amount must be greater than zero.');
    }
    if (amount > inv.balanceDue + 0.01) {
      throw new Error(`Payment amount cannot exceed balance due (${inv.balanceDue.toFixed(2)}).`);
    }

    const cappedAmount = Math.min(amount, inv.balanceDue);
    validateSplitIfNeeded(cappedAmount, payload.method, payload.splitBreakdown);

    const paymentRecord: InvoicePaymentRecord = {
      id: generateId('pay'),
      invoiceId: inv.id,
      amount: cappedAmount,
      method: payload.method,
      splitBreakdown: payload.method === 'split' ? payload.splitBreakdown : undefined,
      reference: payload.reference?.trim() || undefined,
      note: payload.note?.trim() || undefined,
      recordedBy: payload.recordedBy || 'Staff',
      recordedAt: new Date().toISOString(),
    };

    const nextAmountPaid = roundCurrency(inv.amountPaid + cappedAmount);
    const nextBalanceDue = roundCurrency(Math.max(0, inv.grandTotal - nextAmountPaid));
    const nextStatus = derivePaymentStatus(inv.grandTotal, nextAmountPaid);

    const updated: Invoice = {
      ...inv,
      amountPaid: nextAmountPaid,
      balanceDue: nextBalanceDue,
      paymentStatus: nextStatus,
      payments: [...inv.payments, paymentRecord],
    };

    existing[idx] = updated;
    writeInvoices(existing);
    return updated;
  },

  getCustomerSummaries: async (): Promise<
    Record<string, { invoiceCount: number; totalBilled: number; totalPaid: number; balanceDue: number }>
  > => {
    const invoices = readInvoices();
    const map: Record<
      string,
      { invoiceCount: number; totalBilled: number; totalPaid: number; balanceDue: number }
    > = {};

    for (const inv of invoices) {
      if (!inv.customerId) continue;
      if (!map[inv.customerId]) {
        map[inv.customerId] = {
          invoiceCount: 0,
          totalBilled: 0,
          totalPaid: 0,
          balanceDue: 0,
        };
      }
      map[inv.customerId].invoiceCount += 1;
      map[inv.customerId].totalBilled = roundCurrency(
        map[inv.customerId].totalBilled + inv.grandTotal
      );
      map[inv.customerId].totalPaid = roundCurrency(
        map[inv.customerId].totalPaid + inv.amountPaid
      );
      map[inv.customerId].balanceDue = roundCurrency(
        map[inv.customerId].balanceDue + inv.balanceDue
      );
    }

    return map;
  },
};
