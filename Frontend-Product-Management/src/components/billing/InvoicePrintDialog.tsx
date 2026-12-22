'use client';

import React, { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import {
  Lock as LockIcon,
  Print as PrintIcon,
  Receipt as ReceiptIcon,
  Description as A4Icon,
} from '@mui/icons-material';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import type { Invoice, Shop } from '@/types';

interface InvoicePrintDialogProps {
  open: boolean;
  invoice: Invoice | null;
  shop: Shop | null;
  onClose: () => void;
  onRecordPayment?: (invoice: Invoice) => void;
}

const statusColors: Record<string, { bg: string; color: string; label: string }> = {
  paid: { bg: '#dcfce7', color: '#166534', label: 'PAID' },
  partial: { bg: '#fef3c7', color: '#92400e', label: 'PARTIAL' },
  unpaid: { bg: '#fee2e2', color: '#991b1b', label: 'UNPAID' },
};

export default function InvoicePrintDialog({
  open,
  invoice,
  shop,
  onClose,
  onRecordPayment,
}: InvoicePrintDialogProps) {
  const [paperMode, setPaperMode] = useState<'a4' | 'thermal'>('a4');

  if (!invoice) return null;

  const currency = shop?.currency || 'INR';
  const badge = statusColors[invoice.paymentStatus] || statusColors.unpaid;

  const handlePrint = () => {
    window.print();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle
        className="no-print"
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1.5,
          borderBottom: '1px solid #e2e8f0',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Invoice {invoice.invoiceNumber}
          </Typography>
          <Chip
            icon={<LockIcon sx={{ fontSize: 14 }} />}
            label="Immutable"
            size="small"
            sx={{ bgcolor: '#f1f5f9', color: '#475569', fontWeight: 600, fontSize: '0.7rem' }}
          />
        </Box>

        <ToggleButtonGroup
          size="small"
          value={paperMode}
          exclusive
          onChange={(_, val) => {
            if (val) setPaperMode(val);
          }}
        >
          <ToggleButton value="a4">
            <A4Icon fontSize="small" sx={{ mr: 0.5 }} /> A4 / PDF
          </ToggleButton>
          <ToggleButton value="thermal">
            <ReceiptIcon fontSize="small" sx={{ mr: 0.5 }} /> 80mm Receipt
          </ToggleButton>
        </ToggleButtonGroup>
      </DialogTitle>

      <DialogContent sx={{ bgcolor: '#f8fafc', p: { xs: 2, sm: 3 } }}>
        <Box
          className="printable-invoice-area"
          sx={{
            mx: 'auto',
            width: paperMode === 'thermal' ? '320px' : '100%',
            maxWidth: paperMode === 'thermal' ? '320px' : '780px',
            bgcolor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: paperMode === 'thermal' ? 1 : 2,
            p: paperMode === 'thermal' ? 2 : { xs: 2.5, sm: 4 },
            fontSize: paperMode === 'thermal' ? '0.78rem' : '0.875rem',
          }}
        >
          {/* Header */}
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexDirection: paperMode === 'thermal' ? 'column' : 'row',
              gap: 2,
              mb: 2.5,
            }}
          >
            <Box>
              <Typography variant={paperMode === 'thermal' ? 'subtitle1' : 'h5'} sx={{ fontWeight: 800, color: '#0f172a' }}>
                {shop?.name || 'Retail Shop'}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                Category: {(shop?.shopType || 'general').toUpperCase()}
              </Typography>
              {shop?.gstin && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                  GSTIN: <strong>{shop.gstin}</strong>
                </Typography>
              )}
            </Box>

            <Box sx={{ textAlign: paperMode === 'thermal' ? 'left' : 'right' }}>
              <Chip
                label={badge.label}
                size="small"
                sx={{
                  bgcolor: badge.bg,
                  color: badge.color,
                  fontWeight: 800,
                  mb: 0.75,
                }}
              />
              <Typography variant="body2" sx={{ fontWeight: 700, color: '#0f172a' }}>
                {invoice.invoiceNumber}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                Date: {formatDateTime(invoice.createdAt)}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                Cashier: {invoice.cashierName}
              </Typography>
            </Box>
          </Box>

          <Divider sx={{ mb: 2 }} />

          {/* Bill To */}
          <Box sx={{ mb: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Bill To
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700, color: '#0f172a' }}>
              {invoice.customerName}
            </Typography>
            {invoice.customerPhone && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                Phone: {invoice.customerPhone}
              </Typography>
            )}
            {invoice.customerAddress && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                {invoice.customerAddress}
              </Typography>
            )}
          </Box>

          {/* Items Table */}
          <Table size="small" sx={{ mb: 2.5 }}>
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, px: 1 }}>Item</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, px: 1 }}>Qty</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, px: 1 }}>Rate</TableCell>
                {paperMode === 'a4' && (
                  <>
                    <TableCell align="right" sx={{ fontWeight: 700, px: 1 }}>Disc</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, px: 1 }}>Tax</TableCell>
                  </>
                )}
                <TableCell align="right" sx={{ fontWeight: 700, px: 1 }}>Total</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoice.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell sx={{ px: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 'inherit' }}>
                      {item.name}
                    </Typography>
                    {paperMode === 'thermal' && (item.discountAmount > 0 || item.taxAmount > 0) && (
                      <Typography variant="caption" color="text.secondary">
                        Disc: {formatCurrency(item.discountAmount, currency)} • Tax ({item.taxRate}%):{' '}
                        {formatCurrency(item.taxAmount, currency)}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="right" sx={{ px: 1 }}>{item.quantity}</TableCell>
                  <TableCell align="right" sx={{ px: 1 }}>
                    {formatCurrency(item.unitPrice, currency)}
                  </TableCell>
                  {paperMode === 'a4' && (
                    <>
                      <TableCell align="right" sx={{ px: 1 }}>
                        {item.discountAmount > 0
                          ? `-${formatCurrency(item.discountAmount, currency)}`
                          : '—'}
                      </TableCell>
                      <TableCell align="right" sx={{ px: 1 }}>
                        {item.taxRate > 0
                          ? `${formatCurrency(item.taxAmount, currency)} (${item.taxRate}%)`
                          : '0%'}
                      </TableCell>
                    </>
                  )}
                  <TableCell align="right" sx={{ fontWeight: 600, px: 1 }}>
                    {formatCurrency(item.lineTotal, currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {/* Totals */}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2.5 }}>
            <Box sx={{ width: paperMode === 'thermal' ? '100%' : 280, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">Subtotal</Typography>
                <Typography variant="body2">{formatCurrency(invoice.subtotal, currency)}</Typography>
              </Box>
              {invoice.itemDiscountTotal > 0 && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">Item Discounts</Typography>
                  <Typography variant="body2" color="error.main">
                    -{formatCurrency(invoice.itemDiscountTotal, currency)}
                  </Typography>
                </Box>
              )}
              {invoice.billDiscountAmount > 0 && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">Bill Discount</Typography>
                  <Typography variant="body2" color="error.main">
                    -{formatCurrency(invoice.billDiscountAmount, currency)}
                  </Typography>
                </Box>
              )}
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">
                  Tax {invoice.taxInclusive ? '(Included)' : '(Added)'}
                </Typography>
                <Typography variant="body2">{formatCurrency(invoice.taxTotal, currency)}</Typography>
              </Box>
              <Divider />
              <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 0.5 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Grand Total</Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                  {formatCurrency(invoice.grandTotal, currency)}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" sx={{ color: '#166534', fontWeight: 600 }}>Amount Paid</Typography>
                <Typography variant="body2" sx={{ color: '#166534', fontWeight: 700 }}>
                  {formatCurrency(invoice.amountPaid, currency)}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography
                  variant="body2"
                  sx={{ color: invoice.balanceDue > 0 ? '#991b1b' : '#475569', fontWeight: 700 }}
                >
                  Balance Due
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ color: invoice.balanceDue > 0 ? '#991b1b' : '#475569', fontWeight: 800 }}
                >
                  {formatCurrency(invoice.balanceDue, currency)}
                </Typography>
              </Box>
            </Box>
          </Box>

          {/* Payment History */}
          {invoice.payments.length > 0 && (
            <>
              <Divider sx={{ mb: 1.5 }} />
              <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                Payment History
              </Typography>
              <Box sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                {invoice.payments.map((pay) => (
                  <Box
                    key={pay.id}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '0.8rem',
                      py: 0.5,
                      borderBottom: '1px dashed #e2e8f0',
                    }}
                  >
                    <Box>
                      <strong>{pay.method.toUpperCase()}</strong>
                      {pay.method === 'split' && pay.splitBreakdown && (
                        <span>
                          {' '}
                          (Cash: {formatCurrency(pay.splitBreakdown.cash, currency)}, UPI:{' '}
                          {formatCurrency(pay.splitBreakdown.upi, currency)}, Card:{' '}
                          {formatCurrency(pay.splitBreakdown.card, currency)})
                        </span>
                      )}
                      {pay.reference ? ` • Ref: ${pay.reference}` : ''}
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        {formatDateTime(pay.recordedAt)} • {pay.recordedBy}
                      </Typography>
                    </Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {formatCurrency(pay.amount, currency)}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </>
          )}

          {invoice.notes && (
            <Box sx={{ mt: 2, pt: 1.5, borderTop: '1px solid #f1f5f9' }}>
              <Typography variant="caption" color="text.secondary">
                <strong>Notes:</strong> {invoice.notes}
              </Typography>
            </Box>
          )}

          <Box sx={{ mt: 3, textAlign: 'center' }}>
            <Typography variant="caption" color="text.secondary">
              Thank you for your business! • Computer-generated invoice
            </Typography>
          </Box>
        </Box>
      </DialogContent>

      <DialogActions className="no-print" sx={{ p: 2.5, justifyContent: 'space-between' }}>
        <Box>
          {invoice.balanceDue > 0 && onRecordPayment && (
            <Button
              variant="outlined"
              color="warning"
              onClick={() => onRecordPayment(invoice)}
            >
              Record Payment ({formatCurrency(invoice.balanceDue, currency)} due)
            </Button>
          )}
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Button onClick={onClose}>Close</Button>
          <Button
            variant="contained"
            startIcon={<PrintIcon />}
            onClick={handlePrint}
            sx={{ bgcolor: '#0f172a', color: '#fff', '&:hover': { bgcolor: '#1e293b' } }}
          >
            Print / Save PDF
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
}
