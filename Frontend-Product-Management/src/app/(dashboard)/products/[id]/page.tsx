'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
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
  Divider,
  MenuItem,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  ReceiptLong as BillingIcon,
} from '@mui/icons-material';

import ModuleDisabledState from '@/components/ui/ModuleDisabledState';
import { productService } from '@/services/productService';
import { categoryService } from '@/services/api/categoryService';
import { moduleService } from '@/services/api/moduleService';
import { shopService } from '@/services/api/shopService';
import { formatCurrency, formatDateTime, getErrorMessage } from '@/lib/utils';
import type { Category, Product } from '@/types';

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const productId = params?.id;

  const [product, setProduct] = useState<Product | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [currency, setCurrency] = useState('INR');
  const [loading, setLoading] = useState(true);
  const [moduleDisabled, setModuleDisabled] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const loadProduct = useCallback(async () => {
    if (!productId) return;
    try {
      const [modRes, shopRes] = await Promise.all([
        moduleService.getModules(),
        shopService.getCurrentShop().catch(() => null),
      ]);
      if (shopRes?.data?.currency) setCurrency(shopRes.data.currency);

      const invModule = modRes.data?.find((m) => m.moduleName === 'inventory');
      if (invModule && !invModule.isEnabled) {
        setModuleDisabled(true);
        return;
      }

      setModuleDisabled(false);
      const [prodRes, catRes] = await Promise.all([
        productService.getById(productId),
        categoryService.getCategories(),
      ]);
      setProduct(prodRes.data);
      setCategories(catRes.data || []);
    } catch (err: unknown) {
      const msg = getErrorMessage(err, 'Failed to load product');
      if (msg.includes('Module is disabled') || msg.includes('403')) {
        setModuleDisabled(true);
      } else {
        setFeedback({ type: 'error', message: msg });
      }
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void Promise.resolve().then(() => loadProduct());
  }, [loadProduct]);

  const handleOpenEdit = () => {
    if (!product) return;
    setName(product.name);
    setDescription(product.description || '');
    setPrice(String(product.price));
    setStock(String(product.stock));
    setCategoryId(product.categoryId || '');
    setImageUrl(product.imageUrl || '');
    setEditOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await productService.update(product.id, {
        name: name.trim(),
        description: description.trim(),
        price: Number(price),
        stock: Number(stock),
        categoryId: categoryId || null,
        imageUrl: imageUrl.trim() ? imageUrl.trim() : null,
      });
      setProduct(res.data);
      setEditOpen(false);
      setFeedback({ type: 'success', message: 'Product updated successfully.' });
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Failed to update product') });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!product) return;
    if (!confirm(`Delete "${product.name}" permanently?`)) return;
    try {
      await productService.delete(product.id);
      router.push('/products');
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Failed to delete product') });
    }
  };

  if (moduleDisabled) {
    return (
      <ModuleDisabledState
        title="Inventory & Products Module is Disabled"
        description="Enable the Inventory module in Shop Module Settings to view and edit product details."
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

  if (!product) {
    return (
      <Box sx={{ maxWidth: 800, mx: 'auto' }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => router.push('/products')} sx={{ mb: 2 }}>
          Back to Products
        </Button>
        <Alert severity="error">{feedback?.message || 'Product not found.'}</Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 920, mx: 'auto' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => router.push('/products')}>
          Back to Products
        </Button>
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            startIcon={<BillingIcon />}
            onClick={() => router.push(`/billing?productId=${product.id}`)}
          >
            Add to Bill
          </Button>
          <Button variant="outlined" startIcon={<EditIcon />} onClick={handleOpenEdit}>
            Edit
          </Button>
          <Button variant="outlined" color="error" startIcon={<DeleteIcon />} onClick={handleDelete}>
            Delete
          </Button>
        </Box>
      </Box>

      {feedback && (
        <Alert severity={feedback.type} sx={{ mb: 3 }} onClose={() => setFeedback(null)}>
          {feedback.message}
        </Alert>
      )}

      <Paper elevation={0} sx={{ p: { xs: 2.5, sm: 4 }, borderRadius: 3, border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 3 }}>
          {product.imageUrl && (
            <Box
              component="img"
              src={product.imageUrl}
              alt={product.name}
              sx={{
                width: { xs: '100%', sm: 200 },
                height: 200,
                objectFit: 'cover',
                borderRadius: 2,
                border: '1px solid #e2e8f0',
                bgcolor: '#f8fafc',
              }}
            />
          )}
          <Box sx={{ flex: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mb: 1 }}>
              <Typography variant="h5" sx={{ fontWeight: 700, color: '#0f172a' }}>
                {product.name}
              </Typography>
              <Chip
                label={product.category || 'Uncategorized'}
                size="small"
                sx={{ fontWeight: 600, bgcolor: '#f1f5f9', color: '#334155' }}
              />
            </Box>

            <Typography variant="h4" sx={{ fontWeight: 700, color: '#0f172a', my: 1.5 }}>
              {formatCurrency(product.price, currency)}
            </Typography>

            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {product.description || 'No description provided.'}
            </Typography>

            <Divider sx={{ my: 2 }} />

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  AVAILABLE STOCK
                </Typography>
                <Typography variant="body1" sx={{ fontWeight: 700, color: product.stock <= 5 ? '#b45309' : '#166534' }}>
                  {product.stock}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  CREATED
                </Typography>
                <Typography variant="body2">{formatDateTime(product.createdAt)}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  LAST UPDATED
                </Typography>
                <Typography variant="body2">{formatDateTime(product.updatedAt)}</Typography>
              </Box>
            </Box>
          </Box>
        </Box>
      </Paper>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Edit Product</DialogTitle>
        <form onSubmit={handleSave}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="Product Name"
              required
              size="small"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <TextField
              label="Description"
              multiline
              rows={2}
              size="small"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <TextField
                label={`Price (${currency})`}
                type="number"
                required
                size="small"
                slotProps={{ htmlInput: { step: '0.01', min: '0' } }}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
              <TextField
                label="Stock"
                type="number"
                required
                size="small"
                slotProps={{ htmlInput: { step: '0.001', min: '0' } }}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
              />
            </Box>
            <TextField
              select
              label="Category"
              size="small"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <MenuItem value="">Uncategorized</MenuItem>
              {categories.map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Image URL (Optional)"
              type="url"
              size="small"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
          </DialogContent>
          <DialogActions sx={{ p: 2.5 }}>
            <Button onClick={() => setEditOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saving}
              sx={{ bgcolor: '#0f172a', color: '#fff', '&:hover': { bgcolor: '#1e293b' } }}
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
