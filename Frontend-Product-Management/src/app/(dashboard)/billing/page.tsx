'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  Add as AddIcon,
  DeleteOutlined as RemoveIcon,
  PersonAdd as PersonAddIcon,
  PointOfSale as PosIcon,
  ReceiptLong as InvoicesIcon,
  Remove as MinusIcon,
  ShoppingCart as CartIcon,
} from '@mui/icons-material';

import ModuleDisabledState from '@/components/ui/ModuleDisabledState';
import CustomerFormDialog from '@/components/billing/CustomerFormDialog';
import InvoicePrintDialog from '@/components/billing/InvoicePrintDialog';
import { productService } from '@/services/productService';
import { categoryService } from '@/services/api/categoryService';
import { customerService } from '@/services/api/customerService';
import { billingService } from '@/services/api/billingService';
import { moduleService } from '@/services/api/moduleService';
import { shopService } from '@/services/api/shopService';
import { authService } from '@/services/api/authService';
import { computeBillTotals, DraftCartItem } from '@/lib/billingMath';
import { formatCurrency, getErrorMessage } from '@/lib/utils';
import type {
  Category,
  Customer,
  DiscountType,
  Invoice,
  PaymentMethod,
  PaymentSplitBreakdown,
  PaymentStatus,
  Product,
  Shop,
} from '@/types';

const GST_RATES = [0, 5, 12, 18, 28];

function makeLineId(): string {
  return `line_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function BillingPosPage() {
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerBalances, setCustomerBalances] = useState<Record<string, number>>({});
  const [shop, setShop] = useState<Shop | null>(null);
  const [cashierName, setCashierName] = useState('Staff');

  const [loading, setLoading] = useState(true);
  const [billingDisabled, setBillingDisabled] = useState(false);
  const [inventoryDisabled, setInventoryDisabled] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Catalogue search & filter
  const [productSearch, setProductSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Cart & Bill configuration
  const [cart, setCart] = useState<DraftCartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [defaultTaxRate, setDefaultTaxRate] = useState<number>(0);
  const [taxInclusive, setTaxInclusive] = useState<boolean>(false);
  const [billDiscountType, setBillDiscountType] = useState<DiscountType>('flat');
  const [billDiscountValue, setBillDiscountValue] = useState<number>(0);
  const [notes, setNotes] = useState('');

  // Payment controls
  const [paymentChoice, setPaymentChoice] = useState<PaymentStatus>('paid');
  const [amountPaidNow, setAmountPaidNow] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [split, setSplit] = useState<PaymentSplitBreakdown>({ cash: 0, upi: 0, card: 0 });
  const [paymentReference, setPaymentReference] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Dialogs
  const [customerDialogOpen, setCustomerDialogOpen] = useState(false);
  const [customItemOpen, setCustomItemOpen] = useState(false);
  const [customItemName, setCustomItemName] = useState('');
  const [customItemPrice, setCustomItemPrice] = useState('');
  const [customItemQty, setCustomItemQty] = useState('1');
  const [customItemTax, setCustomItemTax] = useState('0');
  const [createdInvoice, setCreatedInvoice] = useState<Invoice | null>(null);

  const currency = shop?.currency || 'INR';

  const loadWorkspace = useCallback(async () => {
    try {
      const [modRes, shopRes, meRes, custList, sumMap] = await Promise.all([
        moduleService.getModules(),
        shopService.getCurrentShop().catch(() => null),
        authService.getMe().catch(() => null),
        customerService.getCustomers(),
        billingService.getCustomerSummaries(),
      ]);

      if (shopRes?.data) setShop(shopRes.data);
      if (meRes?.data?.name) setCashierName(meRes.data.name);
      setCustomers(custList);

      const balMap: Record<string, number> = {};
      for (const [cid, summary] of Object.entries(sumMap)) {
        balMap[cid] = summary.balanceDue;
      }
      setCustomerBalances(balMap);

      const billingMod = modRes.data?.find((m) => m.moduleName === 'billing');
      if (billingMod && !billingMod.isEnabled) {
        setBillingDisabled(true);
        return;
      }
      setBillingDisabled(false);

      const invMod = modRes.data?.find((m) => m.moduleName === 'inventory');
      if (invMod && !invMod.isEnabled) {
        setInventoryDisabled(true);
        setProducts([]);
        setCategories([]);
      } else {
        setInventoryDisabled(false);
        const [prodRes, catRes] = await Promise.all([
          productService.getAll(1, 100),
          categoryService.getCategories(),
        ]);
        const loadedProducts = prodRes.data || [];
        setProducts(loadedProducts);
        setCategories(catRes.data || []);

        if (typeof window !== 'undefined') {
          const prefillProductId = new URLSearchParams(window.location.search).get('productId');
          if (prefillProductId) {
            const found = loadedProducts.find((p) => p.id === prefillProductId);
            if (found) {
              setCart((prev) => {
                if (prev.some((item) => item.productId === found.id)) return prev;
                return [
                  ...prev,
                  {
                    id: makeLineId(),
                    productId: found.id,
                    name: found.name,
                    unitPrice: found.price,
                    quantity: 1,
                    discountType: 'flat',
                    discountValue: 0,
                    taxRate: 0,
                  },
                ];
              });
            }
          }
        }
      }
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Failed to load billing workspace') });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadWorkspace());
  }, [loadWorkspace]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        selectedCategory === 'all' ||
        p.categoryId === selectedCategory ||
        p.category === selectedCategory;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, productSearch, selectedCategory]);

  const billTotals = useMemo(
    () => computeBillTotals(cart, billDiscountType, billDiscountValue, taxInclusive),
    [cart, billDiscountType, billDiscountValue, taxInclusive]
  );

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const addProductToCart = (product: Product) => {
    setCart((prev) => {
      const existingIdx = prev.findIndex((i) => i.productId === product.id);
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: next[existingIdx].quantity + 1,
        };
        return next;
      }
      return [
        ...prev,
        {
          id: makeLineId(),
          productId: product.id,
          name: product.name,
          unitPrice: product.price,
          quantity: 1,
          discountType: 'flat',
          discountValue: 0,
          taxRate: defaultTaxRate,
        },
      ];
    });
  };

  const updateCartItem = (id: string, patch: Partial<DraftCartItem>) => {
    setCart((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeCartItem = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(customItemPrice);
    const qty = Number(customItemQty);
    if (!customItemName.trim() || !Number.isFinite(price) || price < 0 || qty <= 0) {
      return;
    }
    setCart((prev) => [
      ...prev,
      {
        id: makeLineId(),
        productId: null,
        name: customItemName.trim(),
        unitPrice: price,
        quantity: qty,
        discountType: 'flat',
        discountValue: 0,
        taxRate: Number(customItemTax) || 0,
      },
    ]);
    setCustomItemName('');
    setCustomItemPrice('');
    setCustomItemQty('1');
    setCustomItemTax(String(defaultTaxRate));
    setCustomItemOpen(false);
  };

  const resetBill = () => {
    setCart([]);
    setSelectedCustomerId('');
    setBillDiscountValue(0);
    setNotes('');
    setPaymentChoice('paid');
    setAmountPaidNow('');
    setPaymentMethod('cash');
    setSplit({ cash: 0, upi: 0, card: 0 });
    setPaymentReference('');
  };

  const handleFinalizeBill = async () => {
    setFeedback(null);
    if (!cart.length) {
      setFeedback({ type: 'error', message: 'Add at least one item before generating an invoice.' });
      return;
    }

    const paidAmount =
      paymentChoice === 'paid'
        ? billTotals.grandTotal
        : paymentChoice === 'partial'
          ? Number(amountPaidNow) || 0
          : 0;

    setSubmitting(true);
    try {
      const invoice = await billingService.createInvoice({
        customerId: selectedCustomer?.id || null,
        customerName: selectedCustomer?.name || 'Walk-in Customer',
        customerPhone: selectedCustomer?.phone || null,
        customerAddress: selectedCustomer?.address || null,
        items: cart,
        billDiscountType,
        billDiscountValue,
        taxInclusive,
        paymentStatusChoice: paymentChoice,
        amountPaidNow: paidAmount,
        paymentMethod,
        splitBreakdown: paymentMethod === 'split' ? split : undefined,
        paymentReference,
        notes,
        cashierName,
      });

      setCreatedInvoice(invoice);
      setFeedback({
        type: 'success',
        message: `Invoice ${invoice.invoiceNumber} finalized (${invoice.paymentStatus.toUpperCase()}).`,
      });
      resetBill();
      loadWorkspace();
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Failed to finalize invoice') });
    } finally {
      setSubmitting(false);
    }
  };

  if (billingDisabled) {
    return (
      <ModuleDisabledState
        title="POS & Billing Module is Disabled"
        description="The Billing module has been turned off in Shop Module Settings. Enable Billing to create bills and record payments."
      />
    );
  }

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
        <CircularProgress />
      </Box>
    );
  }

  const customerExistingDue = selectedCustomer ? customerBalances[selectedCustomer.id] || 0 : 0;
  const projectedNewDue =
    paymentChoice === 'paid'
      ? 0
      : paymentChoice === 'unpaid'
        ? billTotals.grandTotal
        : Math.max(0, billTotals.grandTotal - (Number(amountPaidNow) || 0));
  const exceedsCreditLimit =
    !!selectedCustomer &&
    selectedCustomer.creditLimit > 0 &&
    customerExistingDue + projectedNewDue > selectedCustomer.creditLimit;

  return (
    <Box sx={{ maxWidth: 1360, mx: 'auto' }}>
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
            POS Billing Counter
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Select products, apply discounts & tax, choose Paid/Partial/Unpaid, and print immutable invoices.
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={() => {
              setCustomItemTax(String(defaultTaxRate));
              setCustomItemOpen(true);
            }}
          >
            Custom Item
          </Button>
          <Button
            variant="outlined"
            startIcon={<InvoicesIcon />}
            onClick={() => router.push('/orders')}
          >
            View All Invoices
          </Button>
        </Box>
      </Box>

      {feedback && (
        <Alert severity={feedback.type} sx={{ mb: 3 }} onClose={() => setFeedback(null)}>
          {feedback.message}
        </Alert>
      )}

      {inventoryDisabled && (
        <Alert severity="info" sx={{ mb: 3 }}>
          Inventory module is currently disabled. You can still bill using <strong>Custom Item</strong>.
        </Alert>
      )}

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1.15fr 1fr' },
          gap: 3,
          alignItems: 'start',
        }}
      >
        {/* Left: Product Catalogue Picker */}
        <Paper
          elevation={0}
          sx={{ p: 2.5, borderRadius: 3, border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 1.5, flexWrap: 'wrap' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#0f172a' }}>
              Product Catalogue ({filteredProducts.length})
            </Typography>
            <TextField
              select
              size="small"
              label="Default Tax %"
              value={defaultTaxRate}
              onChange={(e) => setDefaultTaxRate(Number(e.target.value))}
              sx={{ minWidth: 130 }}
            >
              {GST_RATES.map((rate) => (
                <MenuItem key={rate} value={rate}>
                  GST {rate}%
                </MenuItem>
              ))}
            </TextField>
          </Box>

          <TextField
            fullWidth
            size="small"
            placeholder="Search products by name or category…"
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
            sx={{ mb: 2 }}
          />

          {/* Category Filter Chips */}
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2.5 }}>
            <Chip
              label="All"
              clickable
              size="small"
              onClick={() => setSelectedCategory('all')}
              sx={{
                fontWeight: 600,
                bgcolor: selectedCategory === 'all' ? '#0f172a' : '#f1f5f9',
                color: selectedCategory === 'all' ? '#ffffff' : '#334155',
              }}
            />
            {categories.map((cat) => (
              <Chip
                key={cat.id}
                label={cat.name}
                clickable
                size="small"
                onClick={() => setSelectedCategory(cat.id)}
                sx={{
                  fontWeight: 600,
                  bgcolor: selectedCategory === cat.id ? '#0f172a' : '#f1f5f9',
                  color: selectedCategory === cat.id ? '#ffffff' : '#334155',
                }}
              />
            ))}
          </Box>

          {filteredProducts.length === 0 ? (
            <Box sx={{ py: 6, textAlign: 'center', color: '#64748b' }}>
              <Typography variant="body2" sx={{ mb: 1.5 }}>
                No matching products in catalogue.
              </Typography>
              <Button size="small" variant="outlined" onClick={() => router.push('/products')}>
                Manage Products
              </Button>
            </Box>
          ) : (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' },
                gap: 1.5,
                maxHeight: 540,
                overflowY: 'auto',
                pr: 0.5,
              }}
            >
              {filteredProducts.map((product) => {
                const inCart = cart.find((c) => c.productId === product.id);
                return (
                  <Card
                    key={product.id}
                    elevation={0}
                    sx={{
                      borderRadius: 2,
                      border: inCart ? '1.5px solid #0f172a' : '1px solid #e2e8f0',
                      bgcolor: inCart ? '#f8fafc' : '#ffffff',
                    }}
                  >
                    <CardActionArea onClick={() => addProductToCart(product)} sx={{ height: '100%' }}>
                      <CardContent sx={{ p: 1.75 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 0.5 }}>
                          <Typography variant="body2" sx={{ fontWeight: 700, color: '#0f172a' }} noWrap>
                            {product.name}
                          </Typography>
                          {inCart && (
                            <Chip
                              label={`×${inCart.quantity}`}
                              size="small"
                              sx={{ height: 18, fontSize: '0.68rem', fontWeight: 700, bgcolor: '#0f172a', color: '#fff' }}
                            />
                          )}
                        </Box>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap>
                          {product.category || 'Uncategorized'}
                        </Typography>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1.25 }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#0f172a' }}>
                            {formatCurrency(product.price, currency)}
                          </Typography>
                          <Typography
                            variant="caption"
                            sx={{
                              fontWeight: 600,
                              color: product.stock <= 0 ? '#991b1b' : product.stock <= 5 ? '#b45309' : '#166534',
                            }}
                          >
                            Stock: {product.stock}
                          </Typography>
                        </Box>
                      </CardContent>
                    </CardActionArea>
                  </Card>
                );
              })}
            </Box>
          )}
        </Paper>

        {/* Right: Current Bill & Payment Checkout */}
        <Paper
          elevation={0}
          sx={{ p: 2.5, borderRadius: 3, border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}
        >
          {/* Customer Selection */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <TextField
              select
              fullWidth
              size="small"
              label="Customer"
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
            >
              <MenuItem value="">Walk-in Customer</MenuItem>
              {customers.map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                </MenuItem>
              ))}
            </TextField>
            <Tooltip title="Quick Add Customer">
              <IconButton
                onClick={() => setCustomerDialogOpen(true)}
                sx={{ border: '1px solid #cbd5e1', borderRadius: 2 }}
              >
                <PersonAddIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>

          {selectedCustomer && (
            <Box
              sx={{
                p: 1.5,
                mb: 2,
                borderRadius: 2,
                bgcolor: exceedsCreditLimit ? '#fef2f2' : '#f8fafc',
                border: exceedsCreditLimit ? '1px solid #fecaca' : '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 1,
              }}
            >
              <Typography variant="caption" color="text.secondary">
                Existing Due: <strong>{formatCurrency(customerExistingDue, currency)}</strong>
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Credit Limit:{' '}
                <strong>
                  {selectedCustomer.creditLimit > 0
                    ? formatCurrency(selectedCustomer.creditLimit, currency)
                    : 'Unlimited'}
                </strong>
              </Typography>
              {exceedsCreditLimit && (
                <Typography variant="caption" color="error.main" sx={{ width: '100%', fontWeight: 700 }}>
                  Warning: Projected balance exceeds this customer&apos;s credit limit!
                </Typography>
              )}
            </Box>
          )}

          {/* Cart Items */}
          {cart.length === 0 ? (
            <Box
              sx={{
                py: 5,
                px: 2,
                textAlign: 'center',
                bgcolor: '#f8fafc',
                borderRadius: 2,
                border: '1px dashed #cbd5e1',
                mb: 2,
              }}
            >
              <CartIcon sx={{ fontSize: 36, color: '#94a3b8', mb: 1 }} />
              <Typography variant="body2" color="text.secondary">
                Click any product on the left (or &ldquo;Custom Item&rdquo;) to start billing.
              </Typography>
            </Box>
          ) : (
            <Box sx={{ maxHeight: 300, overflowY: 'auto', mb: 2 }}>
              <Table size="small">
                <TableHead sx={{ bgcolor: '#f8fafc' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700, px: 1 }}>Item</TableCell>
                    <TableCell sx={{ fontWeight: 700, px: 1 }}>Qty</TableCell>
                    <TableCell sx={{ fontWeight: 700, px: 1 }}>Disc / Tax</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, px: 1 }}>Total</TableCell>
                    <TableCell sx={{ px: 0.5 }} />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {cart.map((item, idx) => {
                    const computed = billTotals.items[idx];
                    return (
                      <TableRow key={item.id}>
                        <TableCell sx={{ px: 1 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {item.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {formatCurrency(item.unitPrice, currency)}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ px: 1 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <IconButton
                              size="small"
                              onClick={() =>
                                item.quantity > 1
                                  ? updateCartItem(item.id, { quantity: item.quantity - 1 })
                                  : removeCartItem(item.id)
                              }
                            >
                              <MinusIcon sx={{ fontSize: 14 }} />
                            </IconButton>
                            <TextField
                              size="small"
                              type="number"
                              value={item.quantity}
                              onChange={(e) =>
                                updateCartItem(item.id, {
                                  quantity: Math.max(0.01, Number(e.target.value) || 1),
                                })
                              }
                              slotProps={{ htmlInput: { min: 0.01, step: 'any', style: { textAlign: 'center', padding: '4px', width: 42 } } }}
                            />
                            <IconButton
                              size="small"
                              onClick={() =>
                                updateCartItem(item.id, { quantity: item.quantity + 1 })
                              }
                            >
                              <AddIcon sx={{ fontSize: 14 }} />
                            </IconButton>
                          </Box>
                        </TableCell>
                        <TableCell sx={{ px: 1 }}>
                          <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                            <TextField
                              size="small"
                              type="number"
                              placeholder="Disc"
                              value={item.discountValue || ''}
                              onChange={(e) =>
                                updateCartItem(item.id, {
                                  discountValue: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              slotProps={{ htmlInput: { min: 0, step: '0.01', style: { padding: '4px 6px', width: 52 } } }}
                            />
                            <TextField
                              select
                              size="small"
                              value={item.discountType}
                              onChange={(e) =>
                                updateCartItem(item.id, {
                                  discountType: e.target.value as DiscountType,
                                })
                              }
                              sx={{ minWidth: 52 }}
                            >
                              <MenuItem value="flat">₹</MenuItem>
                              <MenuItem value="percent">%</MenuItem>
                            </TextField>
                            <TextField
                              select
                              size="small"
                              value={item.taxRate}
                              onChange={(e) =>
                                updateCartItem(item.id, { taxRate: Number(e.target.value) })
                              }
                              sx={{ minWidth: 64 }}
                            >
                              {GST_RATES.map((r) => (
                                <MenuItem key={r} value={r}>
                                  {r}%
                                </MenuItem>
                              ))}
                            </TextField>
                          </Box>
                        </TableCell>
                        <TableCell align="right" sx={{ px: 1, fontWeight: 700 }}>
                          {formatCurrency(computed?.lineTotal || 0, currency)}
                        </TableCell>
                        <TableCell sx={{ px: 0.5 }}>
                          <IconButton size="small" color="error" onClick={() => removeCartItem(item.id)}>
                            <RemoveIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Box>
          )}

          {/* Bill Discount & Tax Mode */}
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', mb: 2, flexWrap: 'wrap' }}>
            <TextField
              label="Bill Discount"
              type="number"
              size="small"
              value={billDiscountValue || ''}
              onChange={(e) => setBillDiscountValue(Math.max(0, Number(e.target.value) || 0))}
              slotProps={{ htmlInput: { min: 0, step: '0.01' } }}
              sx={{ width: 130 }}
            />
            <TextField
              select
              size="small"
              value={billDiscountType}
              onChange={(e) => setBillDiscountType(e.target.value as DiscountType)}
              sx={{ width: 85 }}
            >
              <MenuItem value="flat">{currency}</MenuItem>
              <MenuItem value="percent">%</MenuItem>
            </TextField>
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={taxInclusive}
                  onChange={(e) => setTaxInclusive(e.target.checked)}
                />
              }
              label={<Typography variant="caption">Tax-Inclusive Prices</Typography>}
            />
          </Box>

          {/* Totals Summary */}
          <Box sx={{ p: 2, borderRadius: 2, bgcolor: '#f8fafc', border: '1px solid #e2e8f0', mb: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="body2" color="text.secondary">Subtotal</Typography>
              <Typography variant="body2">{formatCurrency(billTotals.subtotal, currency)}</Typography>
            </Box>
            {(billTotals.itemDiscountTotal > 0 || billTotals.billDiscountAmount > 0) && (
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                <Typography variant="body2" color="text.secondary">Total Discount</Typography>
                <Typography variant="body2" color="error.main">
                  -{formatCurrency(billTotals.itemDiscountTotal + billTotals.billDiscountAmount, currency)}
                </Typography>
              </Box>
            )}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="body2" color="text.secondary">
                Tax {taxInclusive ? '(Included)' : '(Added)'}
              </Typography>
              <Typography variant="body2">{formatCurrency(billTotals.taxTotal, currency)}</Typography>
            </Box>
            <Divider sx={{ mb: 1 }} />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 800, color: '#0f172a' }}>
                Grand Total
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 800, color: '#0f172a' }}>
                {formatCurrency(billTotals.grandTotal, currency)}
              </Typography>
            </Box>
          </Box>

          {/* Payment Options */}
          <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569', textTransform: 'uppercase', display: 'block', mb: 1 }}>
            Payment Status & Mode
          </Typography>

          <ToggleButtonGroup
            fullWidth
            size="small"
            exclusive
            value={paymentChoice}
            onChange={(_, val) => {
              if (!val) return;
              setPaymentChoice(val);
              if (val === 'partial' && !amountPaidNow) {
                setAmountPaidNow(String(Math.round(billTotals.grandTotal / 2)));
              }
            }}
            sx={{ mb: 2 }}
          >
            <ToggleButton value="paid" sx={{ fontWeight: 700 }}>Paid (Full)</ToggleButton>
            <ToggleButton value="partial" sx={{ fontWeight: 700 }}>Partial</ToggleButton>
            <ToggleButton value="unpaid" sx={{ fontWeight: 700 }}>Unpaid (Udhaar)</ToggleButton>
          </ToggleButtonGroup>

          {paymentChoice === 'partial' && (
            <TextField
              label={`Amount Paid Now (${currency})`}
              type="number"
              fullWidth
              size="small"
              required
              slotProps={{ htmlInput: { step: '0.01', min: '0.01', max: billTotals.grandTotal } }}
              value={amountPaidNow}
              onChange={(e) => setAmountPaidNow(e.target.value)}
              helperText={`Remaining balance due: ${formatCurrency(
                Math.max(0, billTotals.grandTotal - (Number(amountPaidNow) || 0)),
                currency
              )}`}
              sx={{ mb: 2 }}
            />
          )}

          {paymentChoice !== 'unpaid' && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 2 }}>
              <TextField
                select
                label="Payment Method"
                size="small"
                fullWidth
                value={paymentMethod}
                onChange={(e) => {
                  const nextMethod = e.target.value as PaymentMethod;
                  setPaymentMethod(nextMethod);
                  if (nextMethod === 'split') {
                    const targetAmt =
                      paymentChoice === 'paid'
                        ? billTotals.grandTotal
                        : Number(amountPaidNow) || 0;
                    setSplit({ cash: targetAmt, upi: 0, card: 0 });
                  }
                }}
              >
                <MenuItem value="cash">Cash</MenuItem>
                <MenuItem value="upi">UPI</MenuItem>
                <MenuItem value="card">Card</MenuItem>
                <MenuItem value="split">Split (Cash + UPI + Card)</MenuItem>
              </TextField>

              {paymentMethod === 'split' && (
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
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
                label="Payment Reference (Optional)"
                size="small"
                placeholder="UPI ID / Card slip #"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
              />
            </Box>
          )}

          <TextField
            label="Invoice Notes (Optional)"
            size="small"
            fullWidth
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            sx={{ mb: 2 }}
          />

          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <Button
              variant="outlined"
              onClick={resetBill}
              disabled={!cart.length || submitting}
              sx={{ minWidth: 96 }}
            >
              Clear
            </Button>
            <Button
              fullWidth
              variant="contained"
              startIcon={<PosIcon />}
              disabled={!cart.length || submitting}
              onClick={handleFinalizeBill}
              sx={{
                bgcolor: '#0f172a',
                color: '#ffffff',
                fontWeight: 700,
                py: 1.25,
                '&:hover': { bgcolor: '#1e293b' },
              }}
            >
              {submitting ? 'Finalizing…' : 'Finalize Invoice & Print'}
            </Button>
          </Box>
        </Paper>
      </Box>

      {/* Quick Add Customer Dialog */}
      <CustomerFormDialog
        open={customerDialogOpen}
        currency={currency}
        onClose={() => setCustomerDialogOpen(false)}
        onSaved={(saved) => {
          setCustomers((prev) => [saved, ...prev]);
          setSelectedCustomerId(saved.id);
        }}
      />

      <Dialog open={customItemOpen} onClose={() => setCustomItemOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Add Custom / Unlisted Item</DialogTitle>
        <form onSubmit={handleAddCustomItem}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="Item Name"
              required
              size="small"
              value={customItemName}
              onChange={(e) => setCustomItemName(e.target.value)}
            />
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
              <TextField
                label={`Unit Price (${currency})`}
                type="number"
                required
                size="small"
                slotProps={{ htmlInput: { step: '0.01', min: '0' } }}
                value={customItemPrice}
                onChange={(e) => setCustomItemPrice(e.target.value)}
              />
              <TextField
                label="Quantity"
                type="number"
                required
                size="small"
                slotProps={{ htmlInput: { step: '0.01', min: '0.01' } }}
                value={customItemQty}
                onChange={(e) => setCustomItemQty(e.target.value)}
              />
            </Box>
            <TextField
              select
              label="Tax Rate"
              size="small"
              value={customItemTax}
              onChange={(e) => setCustomItemTax(e.target.value)}
            >
              {GST_RATES.map((r) => (
                <MenuItem key={r} value={String(r)}>
                  {r}%
                </MenuItem>
              ))}
            </TextField>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={() => setCustomItemOpen(false)}>Cancel</Button>
            <Button
              type="submit"
              variant="contained"
              sx={{ bgcolor: '#0f172a', color: '#fff', '&:hover': { bgcolor: '#1e293b' } }}
            >
              Add to Bill
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Post-Checkout Invoice Print / PDF Dialog */}
      <InvoicePrintDialog
        open={!!createdInvoice}
        invoice={createdInvoice}
        shop={shop}
        onClose={() => setCreatedInvoice(null)}
      />
    </Box>
  );
}
