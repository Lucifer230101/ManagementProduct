'use client';

import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { billingService } from '@/services/api/billingService';
import { formatCurrency, getErrorMessage } from '@/lib/utils';
import type { Invoice, PaymentMethod, PaymentSplitBreakdown } from '@/types';

interface RecordPaymentDialogProps {
  open: boolean;
  invoice: Invoice | null;
  currency: string;
  recordedBy: string;
  onClose: () => void;
  onSaved: (updated: Invoice) => void;
}

function RecordPaymentBody({
  invoice,
  currency,
  recordedBy,
  onClose,
  onSaved,
}: {
  invoice: Invoice;
  currency: string;
  recordedBy: string;
  onClose: () => void;
  onSaved: (updated: Invoice) => void;
}) {
  const [amount, setAmount] = useState(String(invoice.balanceDue));
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [split, setSplit] = useState<PaymentSplitBreakdown>({
    cash: invoice.balanceDue,
    upi: 0,
    card: 0,
  });
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const updated = await billingService.recordPayment(invoice.id, {
        amount: Number(amount),
        method,
        splitBreakdown: method === 'split' ? split : undefined,
        reference,
        note,
        recordedBy,
      });
      onSaved(updated);
      onClose();
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to record payment'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
        {error && <Alert severity="error">{error}</Alert>}

        <Box
          sx={{
            p: 2,
            borderRadius: 2,
            bgcolor: '#f8fafc',
            border: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1.5,
          }}
        >
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              Customer
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {invoice.customerName}
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              Grand Total
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {formatCurrency(invoice.grandTotal, currency)}
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              Balance Due
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 800, color: '#991b1b' }}>
              {formatCurrency(invoice.balanceDue, currency)}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <TextField
            label={`Payment Amount (${currency})`}
            type="number"
            required
            fullWidth
            size="small"
            slotProps={{ htmlInput: { step: '0.01', min: '0.01', max: invoice.balanceDue } }}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <Button
            size="small"
            variant="outlined"
            onClick={() => setAmount(String(invoice.balanceDue))}
            sx={{ whiteSpace: 'nowrap' }}
          >
            Full Due
          </Button>
        </Box>

        <TextField
          select
          label="Payment Method"
          fullWidth
          size="small"
          value={method}
          onChange={(e) => setMethod(e.target.value as PaymentMethod)}
        >
          <MenuItem value="cash">Cash</MenuItem>
          <MenuItem value="upi">UPI</MenuItem>
          <MenuItem value="card">Card</MenuItem>
          <MenuItem value="split">Split (Cash + UPI + Card)</MenuItem>
        </TextField>

        {method === 'split' && (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5 }}>
            <TextField
              label="Cash"
              type="number"
              size="small"
              slotProps={{ htmlInput: { step: '0.01', min: '0' } }}
              value={split.cash}
              onChange={(e) => setSplit({ ...split, cash: Number(e.target.value) || 0 })}
            />
            <TextField
              label="UPI"
              type="number"
              size="small"
              slotProps={{ htmlInput: { step: '0.01', min: '0' } }}
              value={split.upi}
              onChange={(e) => setSplit({ ...split, upi: Number(e.target.value) || 0 })}
            />
            <TextField
              label="Card"
              type="number"
              size="small"
              slotProps={{ htmlInput: { step: '0.01', min: '0' } }}
              value={split.card}
              onChange={(e) => setSplit({ ...split, card: Number(e.target.value) || 0 })}
            />
          </Box>
        )}

        <TextField
          label="Transaction Reference (Optional)"
          size="small"
          placeholder="UPI Ref / Card Auth ID"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />
        <TextField
          label="Note (Optional)"
          size="small"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </DialogContent>
      <DialogActions sx={{ p: 2.5 }}>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="contained"
          disabled={saving}
          sx={{ bgcolor: '#0f172a', color: '#fff', '&:hover': { bgcolor: '#1e293b' } }}
        >
          {saving ? 'Recording…' : 'Record Payment'}
        </Button>
      </DialogActions>
    </form>
  );
}

export default function RecordPaymentDialog({
  open,
  invoice,
  currency,
  recordedBy,
  onClose,
  onSaved,
}: RecordPaymentDialogProps) {
  if (!invoice) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>
        Record Payment — {invoice.invoiceNumber}
      </DialogTitle>
      {open && (
        <RecordPaymentBody
          key={`${invoice.id}-${invoice.balanceDue}`}
          invoice={invoice}
          currency={currency}
          recordedBy={recordedBy}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}
