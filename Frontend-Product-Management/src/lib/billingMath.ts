import { roundCurrency } from '@/lib/utils';
import type { DiscountType, InvoiceLineItem, PaymentStatus } from '@/types';

export interface DraftCartItem {
  id: string;
  productId?: string | null;
  name: string;
  unitPrice: number;
  quantity: number;
  discountType: DiscountType;
  discountValue: number;
  taxRate: number;
}

export interface BillTotals {
  items: InvoiceLineItem[];
  subtotal: number;
  itemDiscountTotal: number;
  billDiscountAmount: number;
  taxTotal: number;
  grandTotal: number;
}

export function computeDiscountAmount(
  base: number,
  type: DiscountType,
  value: number
): number {
  const safeBase = Math.max(0, base);
  const safeVal = Math.max(0, value || 0);
  if (type === 'percent') {
    const pct = Math.min(100, safeVal);
    return roundCurrency((safeBase * pct) / 100);
  }
  return roundCurrency(Math.min(safeBase, safeVal));
}

export function computeBillTotals(
  draftItems: DraftCartItem[],
  billDiscountType: DiscountType,
  billDiscountValue: number,
  taxInclusive: boolean
): BillTotals {
  let subtotal = 0;
  let itemDiscountTotal = 0;

  const intermediate = draftItems.map((item) => {
    const qty = Math.max(0.001, Number(item.quantity) || 0);
    const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
    const gross = roundCurrency(qty * unitPrice);
    const discountAmount = computeDiscountAmount(gross, item.discountType, item.discountValue);
    const netAfterItemDiscount = roundCurrency(Math.max(0, gross - discountAmount));

    subtotal = roundCurrency(subtotal + gross);
    itemDiscountTotal = roundCurrency(itemDiscountTotal + discountAmount);

    return {
      item,
      qty,
      unitPrice,
      netAfterItemDiscount,
      discountAmount,
    };
  });

  const netBeforeBillDiscount = roundCurrency(Math.max(0, subtotal - itemDiscountTotal));
  const billDiscountAmount = computeDiscountAmount(
    netBeforeBillDiscount,
    billDiscountType,
    billDiscountValue
  );

  const items: InvoiceLineItem[] = intermediate.map((row) => {
    const shareRatio =
      netBeforeBillDiscount > 0 ? row.netAfterItemDiscount / netBeforeBillDiscount : 0;
    const allocatedBillDiscount = roundCurrency(billDiscountAmount * shareRatio);
    const taxableOrGrossAfterBillDiscount = Math.max(
      0,
      row.netAfterItemDiscount - allocatedBillDiscount
    );
    const taxRate = Math.max(0, Number(row.item.taxRate) || 0);

    let taxAmount = 0;
    let lineTotal = 0;

    if (taxInclusive) {
      // Price already includes tax: extract tax portion for breakdown
      taxAmount =
        taxRate > 0
          ? roundCurrency((taxableOrGrossAfterBillDiscount * taxRate) / (100 + taxRate))
          : 0;
      lineTotal = roundCurrency(row.netAfterItemDiscount);
    } else {
      taxAmount = roundCurrency((taxableOrGrossAfterBillDiscount * taxRate) / 100);
      lineTotal = roundCurrency(row.netAfterItemDiscount + taxAmount);
    }

    return {
      id: row.item.id,
      productId: row.item.productId ?? null,
      name: row.item.name,
      unitPrice: row.unitPrice,
      quantity: row.qty,
      discountType: row.item.discountType,
      discountValue: row.item.discountValue,
      discountAmount: row.discountAmount,
      taxRate,
      taxAmount,
      lineTotal,
    };
  });

  const taxTotal = roundCurrency(items.reduce((sum, item) => sum + item.taxAmount, 0));
  const grandTotal = taxInclusive
    ? roundCurrency(Math.max(0, netBeforeBillDiscount - billDiscountAmount))
    : roundCurrency(Math.max(0, netBeforeBillDiscount - billDiscountAmount + taxTotal));

  return {
    items,
    subtotal,
    itemDiscountTotal,
    billDiscountAmount,
    taxTotal,
    grandTotal,
  };
}

export function derivePaymentStatus(grandTotal: number, amountPaid: number): PaymentStatus {
  const paid = roundCurrency(Math.max(0, amountPaid));
  const total = roundCurrency(Math.max(0, grandTotal));
  if (total === 0 || paid >= total) return 'paid';
  if (paid <= 0) return 'unpaid';
  return 'partial';
}
