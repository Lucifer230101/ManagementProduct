'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  Add as AddIcon,
  Lock as LockIcon,
  Payments as PaymentIcon,
  Print as PrintIcon,
  ReceiptLong as ReceiptIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';

import ModuleDisabledState from '@/components/ui/ModuleDisabledState';
import InvoicePrintDialog from '@/components/billing/InvoicePrintDialog';
import RecordPaymentDialog from '@/components/billing/RecordPaymentDialog';
import { billingService } from '@/services/api/billingService';
import { moduleService } from '@/services/api/moduleService';
import { shopService } from '@/services/api/shopService';
import { authService } from '@/services/api/authService';
import { formatCurrency, formatDateTime, getErrorMessage } from '@/lib/utils';
import type { Invoice, PaymentStatus, Shop } from '@/types';

const STATUS_BADGE: Record<PaymentStatus, { bg: string; color: string; label: string }> = {
  paid: { bg: '#dcfce7', color: '#166534', label: 'PAID' },
  partial: { bg: '#fef3c7', color: '#92400e', label: 'PARTIAL' },
  unpaid: { bg: '#fee2e2', color: '#991b1b', label: 'UNPAID' },
};

export default function OrdersInvoicesPage() {
  const router = useRouter();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [allInvoices, setAllInvoices] = useState<Invoice[]>([]);
  const [shop, setShop] = useState<Shop | null>(null);
  const [cashierName, setCashierName] = useState('Staff');

  const [loading, setLoading] = useState(true);
  const [moduleDisabled, setModuleDisabled] = useState(false);
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [printInvoice, setPrintInvoice] = useState<Invoice | null>(null);
  const [paymentInvoice, setPaymentInvoice] = useState<Invoice | null>(null);

  const currency = shop?.currency || 'INR';

  const loadData = useCallback(async () => {
    try {
      const [modRes, shopRes, meRes] = await Promise.all([
        moduleService.getModules(),
        shopService.getCurrentShop().catch(() => null),
        authService.getMe().catch(() => null),
      ]);

      if (shopRes?.data) setShop(shopRes.data);
      if (meRes?.data?.name) setCashierName(meRes.data.name);

      const billingMod = modRes.data?.find((m) => m.moduleName === 'billing');
      if (billingMod && !billingMod.isEnabled) {
        setModuleDisabled(true);
        return;
      }

      setModuleDisabled(false);
      const [filteredList, fullList] = await Promise.all([
        billingService.getInvoices({ status: statusFilter, search }),
        billingService.getInvoices(),
      ]);
      setInvoices(filteredList);
      setAllInvoices(fullList);
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Failed to load invoices') });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, [loadData]);

  const metrics = useMemo(() => {
    let totalBilled = 0;
    let totalPaid = 0;
    let totalDue = 0;
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;

    for (const inv of allInvoices) {
      totalBilled += inv.grandTotal;
      totalPaid += inv.amountPaid;
      totalDue += inv.balanceDue;
      if (inv.paymentStatus === 'paid') paidCount += 1;
      else if (inv.paymentStatus === 'partial') partialCount += 1;
      else unpaidCount += 1;
    }

    return { totalBilled, totalPaid, totalDue, paidCount, partialCount, unpaidCount };
  }, [allInvoices]);

  const pagedInvoices = useMemo(
    () => invoices.slice(page * limit, page * limit + limit),
    [invoices, page, limit]
  );

  if (moduleDisabled) {
    return (
      <ModuleDisabledState
        title="POS & Billing Module is Disabled"
        description="The Billing module is turned off in Shop Module Settings. Enable Billing to view invoices and record payments."
      />
    );
  }

  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto' }}>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: 3,
          flexWrap: 'wrap',
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, color: '#0f172a' }}>
            Invoices & Payments
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Immutable finalized bills, print/PDF tax invoices, and partial or unpaid payment collection.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => router.push('/billing')}
          sx={{
            bgcolor: '#0f172a',
            color: '#ffffff',
            fontWeight: 600,
            '&:hover': { bgcolor: '#1e293b' },
          }}
        >
          New Bill (POS)
        </Button>
      </Box>

      {feedback && (
        <Alert severity={feedback.type} sx={{ mb: 3 }} onClose={() => setFeedback(null)}>
          {feedback.message}
        </Alert>
      )}

      {/* Metrics Summary */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
          gap: 2.5,
          mb: 3,
        }}
      >
        <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}>
          <CardContent sx={{ p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
              TOTAL BILLED ({allInvoices.length} INVOICES)
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, color: '#0f172a', mt: 0.5 }}>
              {formatCurrency(metrics.totalBilled, currency)}
            </Typography>
          </CardContent>
        </Card>

        <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}>
          <CardContent sx={{ p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
              PAYMENTS COLLECTED
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, color: '#166534', mt: 0.5 }}>
              {formatCurrency(metrics.totalPaid, currency)}
            </Typography>
          </CardContent>
        </Card>

        <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}>
          <CardContent sx={{ p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
              PENDING DUES (PARTIAL / UNPAID)
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, color: metrics.totalDue > 0 ? '#991b1b' : '#0f172a', mt: 0.5 }}>
              {formatCurrency(metrics.totalDue, currency)}
            </Typography>
          </CardContent>
        </Card>
      </Box>

      {/* Filter Tabs & Search */}
      <Paper
        elevation={0}
        sx={{ mb: 3, borderRadius: 2, border: '1px solid #e2e8f0', bgcolor: '#ffffff', overflow: 'hidden' }}
      >
        <Tabs
          value={statusFilter}
          onChange={(_, val) => {
            setStatusFilter(val);
            setPage(0);
          }}
          sx={{ borderBottom: '1px solid #f1f5f9', px: 2 }}
        >
          <Tab value="all" label={`All (${allInvoices.length})`} />
          <Tab value="paid" label={`Paid (${metrics.paidCount})`} />
          <Tab value="partial" label={`Partial (${metrics.partialCount})`} />
          <Tab value="unpaid" label={`Unpaid (${metrics.unpaidCount})`} />
        </Tabs>

        <Box sx={{ p: 2, display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <TextField
            size="small"
            placeholder="Search by invoice #, customer name, or phone…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            sx={{ flex: 1, maxWidth: 420 }}
          />
          <IconButton onClick={loadData} title="Refresh" size="small">
            <RefreshIcon />
          </IconButton>
        </Box>
      </Paper>

      {/* Invoices Table */}
      <Paper
        elevation={0}
        sx={{ borderRadius: 3, border: '1px solid #e2e8f0', overflow: 'hidden', bgcolor: '#ffffff' }}
      >
        <TableContainer>
          <Table>
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Invoice #</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Date</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Customer</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, color: '#475569' }}>Total</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, color: '#475569' }}>Paid</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, color: '#475569' }}>Balance</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Status</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, color: '#475569' }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={32} />
                  </TableCell>
                </TableRow>
              ) : pagedInvoices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 6, color: '#64748b' }}>
                    <ReceiptIcon sx={{ fontSize: 40, color: '#cbd5e1', mb: 1 }} />
                    <Typography variant="body2">
                      No invoices found. Create your first bill in POS Billing.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                pagedInvoices.map((inv) => {
                  const badge = STATUS_BADGE[inv.paymentStatus];
                  return (
                    <TableRow key={inv.id} hover>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                          <Typography variant="body2" sx={{ fontWeight: 700, color: '#0f172a' }}>
                            {inv.invoiceNumber}
                          </Typography>
                          <Tooltip title="Finalized invoices are immutable">
                            <LockIcon sx={{ fontSize: 14, color: '#94a3b8' }} />
                          </Tooltip>
                        </Box>
                        <Typography variant="caption" color="text.secondary">
                          {inv.items.length} item(s) • {inv.cashierName}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.8rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                        {formatDateTime(inv.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {inv.customerName}
                        </Typography>
                        {inv.customerPhone && (
                          <Typography variant="caption" color="text.secondary">
                            {inv.customerPhone}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        {formatCurrency(inv.grandTotal, currency)}
                      </TableCell>
                      <TableCell align="right" sx={{ color: '#166534', fontWeight: 600 }}>
                        {formatCurrency(inv.amountPaid, currency)}
                      </TableCell>
                      <TableCell
                        align="right"
                        sx={{
                          fontWeight: 700,
                          color: inv.balanceDue > 0 ? '#991b1b' : '#64748b',
                        }}
                      >
                        {formatCurrency(inv.balanceDue, currency)}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={badge.label}
                          size="small"
                          sx={{
                            fontWeight: 700,
                            fontSize: '0.7rem',
                            bgcolor: badge.bg,
                            color: badge.color,
                          }}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Tooltip title="View / Print / Save PDF">
                          <IconButton size="small" onClick={() => setPrintInvoice(inv)}>
                            <PrintIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {inv.balanceDue > 0 && (
                          <Tooltip title="Record Payment">
                            <IconButton
                              size="small"
                              color="primary"
                              onClick={() => setPaymentInvoice(inv)}
                            >
                              <PaymentIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <TablePagination
          component="div"
          count={invoices.length}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={limit}
          onRowsPerPageChange={(e) => {
            setLimit(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[5, 10, 25]}
        />
      </Paper>

      <InvoicePrintDialog
        open={!!printInvoice}
        invoice={printInvoice}
        shop={shop}
        onClose={() => setPrintInvoice(null)}
        onRecordPayment={(inv) => {
          setPrintInvoice(null);
          setPaymentInvoice(inv);
        }}
      />

      <RecordPaymentDialog
        open={!!paymentInvoice}
        invoice={paymentInvoice}
        currency={currency}
        recordedBy={cashierName}
        onClose={() => setPaymentInvoice(null)}
        onSaved={(updated) => {
          setFeedback({
            type: 'success',
            message: `Payment recorded for ${updated.invoiceNumber}. Status: ${updated.paymentStatus.toUpperCase()}.`,
          });
          loadData();
        }}
      />
    </Box>
  );
}
