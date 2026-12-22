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
  TextField,
} from '@mui/material';
import { customerService } from '@/services/api/customerService';
import { getErrorMessage } from '@/lib/utils';
import type { Customer } from '@/types';

interface CustomerFormDialogProps {
  open: boolean;
  customer?: Customer | null;
  currency: string;
  onClose: () => void;
  onSaved: (customer: Customer) => void;
}

function CustomerFormBody({
  customer,
  currency,
  onClose,
  onSaved,
}: Omit<CustomerFormDialogProps, 'open'>) {
  const [name, setName] = useState(customer?.name || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [email, setEmail] = useState(customer?.email || '');
  const [address, setAddress] = useState(customer?.address || '');
  const [creditLimit, setCreditLimit] = useState(String(customer?.creditLimit ?? 0));
  const [notes, setNotes] = useState(customer?.notes || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        name,
        phone,
        email: email || null,
        address: address || null,
        creditLimit: Number(creditLimit) || 0,
        notes: notes || null,
      };
      const saved = customer
        ? await customerService.updateCustomer(customer.id, payload)
        : await customerService.createCustomer(payload);
      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to save customer'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
        {error && <Alert severity="error">{error}</Alert>}

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
          <TextField
            label="Customer Name"
            required
            size="small"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <TextField
            label="Phone Number"
            required
            size="small"
            placeholder="+91 9876543210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
          <TextField
            label="Email (Optional)"
            type="email"
            size="small"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <TextField
            label={`Credit / Udhaar Limit (${currency})`}
            type="number"
            size="small"
            slotProps={{ htmlInput: { step: '1', min: '0' } }}
            value={creditLimit}
            onChange={(e) => setCreditLimit(e.target.value)}
          />
        </Box>

        <TextField
          label="Address (Optional)"
          multiline
          rows={2}
          size="small"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />
        <TextField
          label="Notes (Optional)"
          size="small"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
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
          {saving ? 'Saving…' : customer ? 'Save Changes' : 'Add Customer'}
        </Button>
      </DialogActions>
    </form>
  );
}

export default function CustomerFormDialog({
  open,
  customer,
  currency,
  onClose,
  onSaved,
}: CustomerFormDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>
        {customer ? `Edit Customer: ${customer.name}` : 'Add New Customer'}
      </DialogTitle>
      {open && (
        <CustomerFormBody
          key={customer?.id || 'new'}
          customer={customer}
          currency={currency}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}
