'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  Delete as DeleteIcon,
  Edit as EditIcon,
  PersonAdd as PersonAddIcon,
  PersonPin as CustomersIcon,
  Print as PrintIcon,
  ReceiptLong as LedgerIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';

import CustomerFormDialog from '@/components/billing/CustomerFormDialog';
import InvoicePrintDialog from '@/components/billing/InvoicePrintDialog';
import RecordPaymentDialog from '@/components/billing/RecordPaymentDialog';
import { customerService } from '@/services/api/customerService';
import { billingService } from '@/services/api/billingService';
import { shopService } from '@/services/api/shopService';
import { authService } from '@/services/api/authService';
import { formatCurrency, formatDateTime, getErrorMessage } from '@/lib/utils';
import type { Customer, Invoice, Shop } from '@/types';

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [summaries, setSummaries] = useState<
    Record<string, { invoiceCount: number; totalBilled: number; totalPaid: number; balanceDue: number }>
  >({});
  const [shop, setShop] = useState<Shop | null>(null);
  const [cashierName, setCashierName] = useState('Staff');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Add/Edit Dialog
  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  // Customer Ledger Dialog
  const [ledgerCustomer, setLedgerCustomer] = useState<Customer | null>(null);
  const [ledgerInvoices, setLedgerInvoices] = useState<Invoice[]>([]);
  const [printInvoice, setPrintInvoice] = useState<Invoice | null>(null);
  const [paymentInvoice, setPaymentInvoice] = useState<Invoice | null>(null);

  const currency = shop?.currency || 'INR';

  const loadData = useCallback(async () => {
    try {
      const [custList, sumMap, shopRes, meRes] = await Promise.all([
        customerService.getCustomers(search),
        billingService.getCustomerSummaries(),
        shopService.getCurrentShop().catch(() => null),
        authService.getMe().catch(() => null),
      ]);
      setCustomers(custList);
      setSummaries(sumMap);
      if (shopRes?.data) setShop(shopRes.data);
      if (meRes?.data?.name) setCashierName(meRes.data.name);
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Failed to load customers') });
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, [loadData]);

  const totals = useMemo(() => {
    let totalDue = 0;
    let creditAccounts = 0;
    for (const c of customers) {
      const due = summaries[c.id]?.balanceDue || 0;
      totalDue += due;
      if (due > 0) creditAccounts += 1;
    }
    return { totalDue, creditAccounts };
  }, [customers, summaries]);

  const openLedger = async (customer: Customer) => {
    setLedgerCustomer(customer);
    const invs = await billingService.getInvoices({ customerId: customer.id });
    setLedgerInvoices(invs);
  };

  const handleDelete = async (customer: Customer) => {
    if (!confirm(`Remove customer "${customer.name}"? Existing invoices will retain their snapshot.`)) {
      return;
    }
    try {
      await customerService.deleteCustomer(customer.id);
      setFeedback({ type: 'success', message: `Customer "${customer.name}" removed.` });
      loadData();
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Failed to delete customer') });
    }
  };

  return (
    <Box sx={{ maxWidth: 1160, mx: 'auto' }}>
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
            Customers & Udhaar Directory
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage customer records, credit limits, and outstanding invoice balances.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<PersonAddIcon />}
          onClick={() => {
            setEditingCustomer(null);
            setFormOpen(true);
          }}
          sx={{
            bgcolor: '#0f172a',
            color: '#ffffff',
            fontWeight: 600,
            '&:hover': { bgcolor: '#1e293b' },
          }}
        >
          Add Customer
        </Button>
      </Box>

      {feedback && (
        <Alert severity={feedback.type} sx={{ mb: 3 }} onClose={() => setFeedback(null)}>
          {feedback.message}
        </Alert>
      )}

      {/* Summary Strip */}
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
              TOTAL CUSTOMERS
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, color: '#0f172a', mt: 0.5 }}>
              {customers.length}
            </Typography>
          </CardContent>
        </Card>

        <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}>
          <CardContent sx={{ p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
              ACCOUNTS WITH DUES
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, color: '#b45309', mt: 0.5 }}>
              {totals.creditAccounts}
            </Typography>
          </CardContent>
        </Card>

        <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}>
          <CardContent sx={{ p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
              TOTAL OUTSTANDING UDHAAR
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, color: totals.totalDue > 0 ? '#991b1b' : '#0f172a', mt: 0.5 }}>
              {formatCurrency(totals.totalDue, currency)}
            </Typography>
          </CardContent>
        </Card>
      </Box>

      {/* Search Bar */}
      <Paper
        elevation={0}
        sx={{ p: 2, mb: 3, borderRadius: 2, border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}
      >
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <TextField
            size="small"
            placeholder="Search by customer name, phone, or email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ flex: 1, maxWidth: 420 }}
          />
          <IconButton onClick={loadData} title="Refresh" size="small">
            <RefreshIcon />
          </IconButton>
        </Box>
      </Paper>

      {/* Customers Table */}
      <Paper
        elevation={0}
        sx={{ borderRadius: 3, border: '1px solid #e2e8f0', overflow: 'hidden', bgcolor: '#ffffff' }}
      >
        <TableContainer>
          <Table>
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Customer</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Contact</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Credit Limit</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Total Billed</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Outstanding Due</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, color: '#475569' }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={32} />
                  </TableCell>
                </TableRow>
              ) : customers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6, color: '#64748b' }}>
                    <CustomersIcon sx={{ fontSize: 40, color: '#cbd5e1', mb: 1 }} />
                    <Typography variant="body2">
                      No customers added yet. Add a customer here or directly from the Billing POS.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                customers.map((customer) => {
                  const summary = summaries[customer.id] || {
                    invoiceCount: 0,
                    totalBilled: 0,
                    totalPaid: 0,
                    balanceDue: 0,
                  };
                  const overLimit =
                    customer.creditLimit > 0 && summary.balanceDue > customer.creditLimit;

                  return (
                    <TableRow key={customer.id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: '#0f172a' }}>
                          {customer.name}
                        </Typography>
                        {customer.address && (
                          <Typography variant="caption" color="text.secondary">
                            {customer.address}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{customer.phone}</Typography>
                        {customer.email && (
                          <Typography variant="caption" color="text.secondary">
                            {customer.email}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>
                        {customer.creditLimit > 0
                          ? formatCurrency(customer.creditLimit, currency)
                          : 'No limit set'}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {formatCurrency(summary.totalBilled, currency)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {summary.invoiceCount} invoice(s)
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={formatCurrency(summary.balanceDue, currency)}
                          size="small"
                          sx={{
                            fontWeight: 700,
                            bgcolor:
                              summary.balanceDue <= 0
                                ? '#dcfce7'
                                : overLimit
                                  ? '#fee2e2'
                                  : '#fef3c7',
                            color:
                              summary.balanceDue <= 0
                                ? '#166534'
                                : overLimit
                                  ? '#991b1b'
                                  : '#92400e',
                          }}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Tooltip title="View Ledger & Invoices">
                          <IconButton size="small" onClick={() => openLedger(customer)}>
                            <LedgerIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Edit Customer">
                          <IconButton
                            size="small"
                            onClick={() => {
                              setEditingCustomer(customer);
                              setFormOpen(true);
                            }}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete Customer">
                          <IconButton size="small" color="error" onClick={() => handleDelete(customer)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Add / Edit Customer Dialog */}
      <CustomerFormDialog
        open={formOpen}
        customer={editingCustomer}
        currency={currency}
        onClose={() => setFormOpen(false)}
        onSaved={(saved) => {
          setFeedback({
            type: 'success',
            message: editingCustomer
              ? `Customer "${saved.name}" updated.`
              : `Customer "${saved.name}" added.`,
          });
          loadData();
        }}
      />

      {/* Customer Ledger Dialog */}
      <Dialog
        open={!!ledgerCustomer}
        onClose={() => setLedgerCustomer(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          Customer Ledger — {ledgerCustomer?.name} ({ledgerCustomer?.phone})
        </DialogTitle>
        <DialogContent>
          {ledgerInvoices.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
              No invoices recorded for this customer yet.
            </Typography>
          ) : (
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Invoice #</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Total</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Paid</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Balance</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {ledgerInvoices.map((inv) => (
                  <TableRow key={inv.id} hover>
                    <TableCell sx={{ fontWeight: 600 }}>{inv.invoiceNumber}</TableCell>
                    <TableCell sx={{ fontSize: '0.8rem', color: '#64748b' }}>
                      {formatDateTime(inv.createdAt)}
                    </TableCell>
                    <TableCell align="right">{formatCurrency(inv.grandTotal, currency)}</TableCell>
                    <TableCell align="right">{formatCurrency(inv.amountPaid, currency)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      {formatCurrency(inv.balanceDue, currency)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={inv.paymentStatus.toUpperCase()}
                        size="small"
                        sx={{
                          fontWeight: 700,
                          fontSize: '0.7rem',
                          bgcolor:
                            inv.paymentStatus === 'paid'
                              ? '#dcfce7'
                              : inv.paymentStatus === 'partial'
                                ? '#fef3c7'
                                : '#fee2e2',
                          color:
                            inv.paymentStatus === 'paid'
                              ? '#166534'
                              : inv.paymentStatus === 'partial'
                                ? '#92400e'
                                : '#991b1b',
                        }}
                      />
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <IconButton size="small" onClick={() => setPrintInvoice(inv)} title="Print / PDF">
                        <PrintIcon fontSize="small" />
                      </IconButton>
                      {inv.balanceDue > 0 && (
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => setPaymentInvoice(inv)}
                          sx={{ ml: 0.5 }}
                        >
                          Pay
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setLedgerCustomer(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      <RecordPaymentDialog
        open={!!paymentInvoice}
        invoice={paymentInvoice}
        currency={currency}
        recordedBy={cashierName}
        onClose={() => setPaymentInvoice(null)}
        onSaved={async () => {
          setFeedback({ type: 'success', message: 'Payment recorded successfully.' });
          await loadData();
          if (ledgerCustomer) {
            const invs = await billingService.getInvoices({ customerId: ledgerCustomer.id });
            setLedgerInvoices(invs);
          }
        }}
      />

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
    </Box>
  );
}
