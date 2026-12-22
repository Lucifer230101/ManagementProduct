'use client';

import React from 'react';
import {
  AppBar,
  Toolbar,
  IconButton,
  Typography,
  Box,
  Chip,
  Breadcrumbs,
} from '@mui/material';
import { Menu as MenuIcon, Storefront as StorefrontIcon } from '@mui/icons-material';
import { usePathname } from 'next/navigation';
import { DRAWER_WIDTH } from './Sidebar';
import { AuthUser } from '@/services/api/authService';

interface TopBarProps {
  user: AuthUser | null;
  shopName?: string;
  currency?: string;
  onDrawerToggle: () => void;
}

const routeTitles: Record<string, { title: string; phase: string }> = {
  '/dashboard': { title: 'Dashboard Overview', phase: 'Phase 1' },
  '/employees': { title: 'Employee Management', phase: 'Phase 1' },
  '/users': { title: 'User Accounts', phase: 'Phase 1' },
  '/roles': { title: 'Roles & Permissions', phase: 'Phase 1' },
  '/modules': { title: 'Module Configuration', phase: 'Phase 1' },
  '/settings': { title: 'Shop Settings', phase: 'Phase 1' },
  '/audit': { title: 'Audit Logs', phase: 'Phase 1' },
  '/billing': { title: 'POS Billing & Checkout', phase: 'Phase 2' },
  '/orders': { title: 'Invoices & Payments', phase: 'Phase 2' },
  '/products': { title: 'Products Catalogue', phase: 'Phase 2' },
  '/categories': { title: 'Product Categories', phase: 'Phase 2' },
  '/customers': { title: 'Customers & Udhaar', phase: 'Phase 2' },
};

export default function TopBar({ user, shopName, currency, onDrawerToggle }: TopBarProps) {
  const pathname = usePathname();
  const matched =
    routeTitles[pathname] ||
    (pathname.startsWith('/products/')
      ? { title: 'Product Details', phase: 'Phase 2' }
      : { title: 'Shop Billing & Management', phase: 'Platform' });

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
        ml: { md: `${DRAWER_WIDTH}px` },
        bgcolor: '#ffffff',
        borderBottom: '1px solid #e2e8f0',
        color: '#0f172a',
      }}
    >
      <Toolbar sx={{ justifyContent: 'space-between', px: { xs: 2, sm: 3 }, minHeight: 64 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={onDrawerToggle}
            sx={{ mr: 1, display: { md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>

          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#0f172a', lineHeight: 1.2 }}>
              {matched.title}
            </Typography>
            <Breadcrumbs aria-label="breadcrumb" sx={{ fontSize: '0.75rem', color: '#64748b' }}>
              <span>{matched.phase}</span>
              <span>{matched.title}</span>
            </Breadcrumbs>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          {shopName && (
            <Chip
              icon={<StorefrontIcon fontSize="small" />}
              label={`${shopName} (${currency || 'INR'})`}
              variant="outlined"
              size="small"
              sx={{
                fontWeight: 600,
                borderColor: '#cbd5e1',
                color: '#334155',
                display: { xs: 'none', sm: 'inline-flex' },
              }}
            />
          )}
          {user?.role && (
            <Chip
              label={user.role}
              size="small"
              sx={{
                bgcolor: '#e2e8f0',
                color: '#1e293b',
                fontWeight: 700,
              }}
            />
          )}
        </Box>
      </Toolbar>
    </AppBar>
  );
}
