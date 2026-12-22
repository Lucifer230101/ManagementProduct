'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Inventory2 as InventoryIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
  Visibility as VisibilityIcon,
} from '@mui/icons-material';

import ModuleDisabledState from '@/components/ui/ModuleDisabledState';
import { productService, ProductPayload } from '@/services/productService';
import { categoryService } from '@/services/api/categoryService';
import { moduleService } from '@/services/api/moduleService';
import { shopService } from '@/services/api/shopService';
import { formatCurrency, getErrorMessage, truncate } from '@/lib/utils';
import type { Category, Product } from '@/types';

const emptyForm = {
  name: '',
  description: '',
  price: '',
  stock: '0',
  categoryId: '',
  newCategoryName: '',
  imageUrl: '',
};

export default function ProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [currency, setCurrency] = useState('INR');
  const [loading, setLoading] = useState(true);
  const [moduleDisabled, setModuleDisabled] = useState(false);

  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Add / Edit Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [modRes, shopRes] = await Promise.all([
        moduleService.getModules(),
        shopService.getCurrentShop().catch(() => null),
      ]);

      if (shopRes?.data?.currency) {
        setCurrency(shopRes.data.currency);
      }

      const invModule = modRes.data?.find((m) => m.moduleName === 'inventory');
      if (invModule && !invModule.isEnabled) {
        setModuleDisabled(true);
        return;
      }

      setModuleDisabled(false);
      const [prodRes, catRes] = await Promise.all([
        productService.getAll(page + 1, limit, appliedSearch),
        categoryService.getCategories(),
      ]);
      setProducts(prodRes.data || []);
      setTotal(prodRes.total || 0);
      setCategories(catRes.data || []);
    } catch (err: unknown) {
      const msg = getErrorMessage(err, 'Failed to load products');
      if (msg.includes('Module is disabled') || msg.includes('403')) {
        setModuleDisabled(true);
      } else {
        setFeedback({ type: 'error', message: msg });
      }
    } finally {
      setLoading(false);
    }
  }, [page, limit, appliedSearch]);

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    if (categoryFilter === 'all') return products;
    if (categoryFilter === 'uncategorized') {
      return products.filter((p) => !p.categoryId && !p.category);
    }
    return products.filter(
      (p) => p.categoryId === categoryFilter || p.category === categoryFilter
    );
  }, [products, categoryFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    setAppliedSearch(searchInput.trim());
  };

  const openCreateDialog = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEditDialog = (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      description: product.description || '',
      price: String(product.price),
      stock: String(product.stock),
      categoryId: product.categoryId || '',
      newCategoryName: '',
      imageUrl: product.imageUrl || '',
    });
    setDialogOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const parsedPrice = Number(form.price);
    const parsedStock = Number(form.stock || 0);
    if (!form.name.trim()) {
      setFeedback({ type: 'error', message: 'Product name is required.' });
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setFeedback({ type: 'error', message: 'Please enter a valid non-negative price.' });
      return;
    }
    if (!Number.isFinite(parsedStock) || parsedStock < 0) {
      setFeedback({ type: 'error', message: 'Please enter a valid non-negative stock quantity.' });
      return;
    }

    const payload: ProductPayload = {
      name: form.name.trim(),
      description: form.description.trim(),
      price: parsedPrice,
      stock: parsedStock,
      imageUrl: form.imageUrl.trim() ? form.imageUrl.trim() : null,
    };

    if (form.newCategoryName.trim()) {
      payload.category = form.newCategoryName.trim();
    } else if (form.categoryId) {
      payload.categoryId = form.categoryId;
    } else {
      payload.categoryId = null;
    }

    setSaving(true);
    try {
      if (editingProduct) {
        await productService.update(editingProduct.id, payload);
        setFeedback({ type: 'success', message: `Product "${payload.name}" updated successfully.` });
      } else {
        await productService.create(payload);
        setFeedback({ type: 'success', message: `Product "${payload.name}" created successfully.` });
      }
      setDialogOpen(false);
      loadData();
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Failed to save product') });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: Product) => {
    if (!confirm(`Delete product "${product.name}"? This action cannot be undone.`)) return;
    setFeedback(null);
    try {
      await productService.delete(product.id);
      setFeedback({ type: 'success', message: `Product "${product.name}" deleted.` });
      setLoading(true);
      loadData();
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Failed to delete product') });
    }
  };

  const renderStockBadge = (stock: number) => {
    if (stock <= 0) {
      return (
        <Chip
          label="Out of Stock (0)"
          size="small"
          sx={{ fontWeight: 600, bgcolor: '#fee2e2', color: '#991b1b' }}
        />
      );
    }
    if (stock <= 5) {
      return (
        <Chip
          label={`Low (${stock})`}
          size="small"
          sx={{ fontWeight: 600, bgcolor: '#fef3c7', color: '#92400e' }}
        />
      );
    }
    return (
      <Chip
        label={`${stock} in stock`}
        size="small"
        sx={{ fontWeight: 600, bgcolor: '#dcfce7', color: '#166534' }}
      />
    );
  };

  if (moduleDisabled) {
    return (
      <ModuleDisabledState
        title="Inventory & Products Module is Disabled"
        description="The Inventory module has been turned off in Shop Module Settings. Enable the Inventory module to manage products and categories."
      />
    );
  }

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
            Products Catalogue
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage store items, selling prices, categories, and available stock for billing.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Button variant="outlined" onClick={() => router.push('/categories')}>
            Manage Categories
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={openCreateDialog}
            sx={{
              bgcolor: '#0f172a',
              color: '#ffffff',
              fontWeight: 600,
              '&:hover': { bgcolor: '#1e293b' },
            }}
          >
            Add Product
          </Button>
        </Box>
      </Box>

      {feedback && (
        <Alert severity={feedback.type} sx={{ mb: 3 }} onClose={() => setFeedback(null)}>
          {feedback.message}
        </Alert>
      )}

      {/* Search & Filter Bar */}
      <Paper
        elevation={0}
        sx={{ p: 2, mb: 3, borderRadius: 2, border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}
      >
        <form
          onSubmit={handleSearch}
          style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}
        >
          <TextField
            size="small"
            placeholder="Search products by name…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            sx={{ flex: 1, minWidth: 220 }}
          />
          <TextField
            select
            size="small"
            label="Category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            sx={{ minWidth: 190 }}
          >
            <MenuItem value="all">All Categories</MenuItem>
            <MenuItem value="uncategorized">Uncategorized</MenuItem>
            {categories.map((c) => (
              <MenuItem key={c.id} value={c.id}>
                {c.name}
              </MenuItem>
            ))}
          </TextField>
          <Button type="submit" variant="outlined" startIcon={<SearchIcon />}>
            Search
          </Button>
          <IconButton onClick={loadData} title="Refresh" size="small">
            <RefreshIcon />
          </IconButton>
        </form>
      </Paper>

      {/* Products Table */}
      <Paper
        elevation={0}
        sx={{ borderRadius: 3, border: '1px solid #e2e8f0', overflow: 'hidden', bgcolor: '#ffffff' }}
      >
        <TableContainer>
          <Table>
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Product</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Category</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Unit Price</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Stock</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Updated</TableCell>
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
              ) : filteredProducts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6, color: '#64748b' }}>
                    <InventoryIcon sx={{ fontSize: 40, color: '#cbd5e1', mb: 1 }} />
                    <Typography variant="body2">
                      No products found. Click &ldquo;Add Product&rdquo; to build your catalogue.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filteredProducts.map((product) => (
                  <TableRow key={product.id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: '#0f172a' }}>
                        {product.name}
                      </Typography>
                      {product.description && (
                        <Typography variant="caption" sx={{ color: '#64748b' }}>
                          {truncate(product.description, 60)}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      {product.category ? (
                        <Chip
                          label={product.category}
                          size="small"
                          sx={{ fontWeight: 600, bgcolor: '#f1f5f9', color: '#334155' }}
                        />
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          Uncategorized
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell sx={{ fontWeight: 700, color: '#0f172a' }}>
                      {formatCurrency(product.price, currency)}
                    </TableCell>
                    <TableCell>{renderStockBadge(product.stock)}</TableCell>
                    <TableCell sx={{ fontSize: '0.85rem', color: '#64748b' }}>
                      {new Date(product.updatedAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Tooltip title="View Details">
                        <IconButton
                          size="small"
                          onClick={() => router.push(`/products/${product.id}`)}
                        >
                          <VisibilityIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Edit Product">
                        <IconButton size="small" onClick={() => openEditDialog(product)}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete Product">
                        <IconButton size="small" color="error" onClick={() => handleDelete(product)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <TablePagination
          component="div"
          count={total}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={limit}
          onRowsPerPageChange={(e) => {
            setLimit(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[5, 10, 25, 50]}
        />
      </Paper>

      {/* Add / Edit Product Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editingProduct ? `Edit Product: ${editingProduct.name}` : 'Add New Product'}
        </DialogTitle>
        <form onSubmit={handleSaveProduct}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="Product Name"
              required
              fullWidth
              size="small"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <TextField
              label="Description"
              fullWidth
              multiline
              rows={2}
              size="small"
              placeholder="Optional SKU, brand, pack size, or notes"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField
                label={`Selling Price (${currency})`}
                type="number"
                required
                size="small"
                slotProps={{ htmlInput: { step: '0.01', min: '0' } }}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
              <TextField
                label="Stock Quantity"
                type="number"
                required
                size="small"
                slotProps={{ htmlInput: { step: '0.001', min: '0' } }}
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField
                select
                label="Existing Category"
                size="small"
                value={form.categoryId}
                onChange={(e) =>
                  setForm({ ...form, categoryId: e.target.value, newCategoryName: '' })
                }
              >
                <MenuItem value="">None</MenuItem>
                {categories.map((c) => (
                  <MenuItem key={c.id} value={c.id}>
                    {c.name}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Or New Category Name"
                size="small"
                placeholder="Creates category on save"
                value={form.newCategoryName}
                onChange={(e) =>
                  setForm({ ...form, newCategoryName: e.target.value, categoryId: '' })
                }
              />
            </Box>

            <TextField
              label="Image URL (Optional)"
              type="url"
              fullWidth
              size="small"
              placeholder="https://example.com/product.jpg"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
            />
          </DialogContent>
          <DialogActions sx={{ p: 2.5 }}>
            <Button onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saving}
              sx={{ bgcolor: '#0f172a', color: '#fff', '&:hover': { bgcolor: '#1e293b' } }}
            >
              {saving ? 'Saving…' : editingProduct ? 'Save Changes' : 'Create Product'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
