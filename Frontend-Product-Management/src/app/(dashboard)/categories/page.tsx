'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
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
  Add as AddIcon,
  Category as CategoryIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';

import ModuleDisabledState from '@/components/ui/ModuleDisabledState';
import { categoryService } from '@/services/api/categoryService';
import { moduleService } from '@/services/api/moduleService';
import { getErrorMessage } from '@/lib/utils';
import type { Category } from '@/types';

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [moduleDisabled, setModuleDisabled] = useState(false);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const modRes = await moduleService.getModules();
      const invModule = modRes.data?.find((m) => m.moduleName === 'inventory');
      if (invModule && !invModule.isEnabled) {
        setModuleDisabled(true);
        return;
      }

      setModuleDisabled(false);
      const res = await categoryService.getCategories();
      setCategories(res.data || []);
    } catch (err: unknown) {
      const msg = getErrorMessage(err, 'Failed to load categories');
      if (msg.includes('Module is disabled') || msg.includes('403')) {
        setModuleDisabled(true);
      } else {
        setFeedback({ type: 'error', message: msg });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadCategories());
  }, [loadCategories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q)
    );
  }, [categories, search]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setDialogOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description || '');
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedback({ type: 'error', message: 'Category name is required.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      if (editing) {
        await categoryService.updateCategory(editing.id, {
          name: name.trim(),
          description: description.trim() || undefined,
        });
        setFeedback({ type: 'success', message: `Category "${name.trim()}" updated.` });
      } else {
        await categoryService.createCategory({
          name: name.trim(),
          description: description.trim() || undefined,
        });
        setFeedback({ type: 'success', message: `Category "${name.trim()}" created.` });
      }
      setDialogOpen(false);
      loadCategories();
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Failed to save category') });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    if (
      !confirm(
        `Delete category "${cat.name}"? Any products in this category will become uncategorized.`
      )
    ) {
      return;
    }
    setFeedback(null);
    try {
      await categoryService.deleteCategory(cat.id);
      setFeedback({ type: 'success', message: `Category "${cat.name}" deleted.` });
      loadCategories();
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Failed to delete category') });
    }
  };

  if (moduleDisabled) {
    return (
      <ModuleDisabledState
        title="Inventory & Categories Module is Disabled"
        description="The Inventory module is currently turned off in Shop Module Settings. Enable it to manage product categories."
      />
    );
  }

  return (
    <Box sx={{ maxWidth: 1000, mx: 'auto' }}>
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
            Product Categories
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Group store items into categories for faster search and POS billing.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={openCreate}
          sx={{
            bgcolor: '#0f172a',
            color: '#ffffff',
            fontWeight: 600,
            '&:hover': { bgcolor: '#1e293b' },
          }}
        >
          Add Category
        </Button>
      </Box>

      {feedback && (
        <Alert severity={feedback.type} sx={{ mb: 3 }} onClose={() => setFeedback(null)}>
          {feedback.message}
        </Alert>
      )}

      <Paper
        elevation={0}
        sx={{ p: 2, mb: 3, borderRadius: 2, border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}
      >
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <TextField
            size="small"
            placeholder="Filter categories…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ flex: 1, maxWidth: 380 }}
          />
          <IconButton onClick={loadCategories} title="Refresh" size="small">
            <RefreshIcon />
          </IconButton>
        </Box>
      </Paper>

      <Paper
        elevation={0}
        sx={{ borderRadius: 3, border: '1px solid #e2e8f0', overflow: 'hidden', bgcolor: '#ffffff' }}
      >
        <TableContainer>
          <Table>
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Name</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Description</TableCell>
                <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Created</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, color: '#475569' }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={4} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={32} />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center" sx={{ py: 6, color: '#64748b' }}>
                    <CategoryIcon sx={{ fontSize: 38, color: '#cbd5e1', mb: 1 }} />
                    <Typography variant="body2">No categories found.</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((cat) => (
                  <TableRow key={cat.id} hover>
                    <TableCell sx={{ fontWeight: 600, color: '#0f172a' }}>{cat.name}</TableCell>
                    <TableCell sx={{ color: '#64748b' }}>
                      {cat.description || '—'}
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.85rem', color: '#64748b' }}>
                      {cat.createdAt ? new Date(cat.createdAt).toLocaleDateString() : '—'}
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Edit Category">
                        <IconButton size="small" onClick={() => openEdit(cat)}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete Category">
                        <IconButton size="small" color="error" onClick={() => handleDelete(cat)}>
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
      </Paper>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editing ? `Edit Category: ${editing.name}` : 'Create Category'}
        </DialogTitle>
        <form onSubmit={handleSave}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="Category Name"
              required
              fullWidth
              size="small"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <TextField
              label="Description"
              fullWidth
              multiline
              rows={2}
              size="small"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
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
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
