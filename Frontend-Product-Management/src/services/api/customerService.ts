import { getUserData } from '../api';
import type { Customer } from '@/types';

export interface CustomerPayload {
  name: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  creditLimit?: number;
  notes?: string | null;
}

function getShopId(): string {
  const user = getUserData<{ shopId?: string }>();
  return user?.shopId || 'default_shop';
}

function storageKey(): string {
  return `pm_phase2_customers_${getShopId()}`;
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `cust_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function readCustomers(): Customer[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(storageKey());
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCustomers(items: Customer[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(storageKey(), JSON.stringify(items));
}

export const customerService = {
  getCustomers: async (search = ''): Promise<Customer[]> => {
    const items = readCustomers().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  },

  getCustomerById: async (id: string): Promise<Customer | null> => {
    return readCustomers().find((c) => c.id === id) || null;
  },

  createCustomer: async (payload: CustomerPayload): Promise<Customer> => {
    const name = payload.name.trim();
    const phone = payload.phone.trim();
    if (!name) throw new Error('Customer name is required.');
    if (!phone) throw new Error('Phone number is required.');

    const existing = readCustomers();
    if (existing.some((c) => c.phone.trim() === phone)) {
      throw new Error(`A customer with phone "${phone}" already exists.`);
    }

    const now = new Date().toISOString();
    const created: Customer = {
      id: generateId(),
      shopId: getShopId(),
      name,
      phone,
      email: payload.email?.trim() || null,
      address: payload.address?.trim() || null,
      creditLimit: Math.max(0, Number(payload.creditLimit) || 0),
      notes: payload.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    };

    writeCustomers([created, ...existing]);
    return created;
  },

  updateCustomer: async (id: string, payload: Partial<CustomerPayload>): Promise<Customer> => {
    const existing = readCustomers();
    const idx = existing.findIndex((c) => c.id === id);
    if (idx < 0) throw new Error('Customer not found.');

    const nextPhone = payload.phone !== undefined ? payload.phone.trim() : existing[idx].phone;
    if (!nextPhone) throw new Error('Phone number is required.');
    if (existing.some((c) => c.id !== id && c.phone.trim() === nextPhone)) {
      throw new Error(`Another customer with phone "${nextPhone}" already exists.`);
    }

    const updated: Customer = {
      ...existing[idx],
      name: payload.name !== undefined ? payload.name.trim() : existing[idx].name,
      phone: nextPhone,
      email: payload.email !== undefined ? payload.email?.trim() || null : existing[idx].email,
      address: payload.address !== undefined ? payload.address?.trim() || null : existing[idx].address,
      creditLimit:
        payload.creditLimit !== undefined
          ? Math.max(0, Number(payload.creditLimit) || 0)
          : existing[idx].creditLimit,
      notes: payload.notes !== undefined ? payload.notes?.trim() || null : existing[idx].notes,
      updatedAt: new Date().toISOString(),
    };

    if (!updated.name) throw new Error('Customer name is required.');

    existing[idx] = updated;
    writeCustomers(existing);
    return updated;
  },

  deleteCustomer: async (id: string): Promise<void> => {
    const existing = readCustomers();
    const filtered = existing.filter((c) => c.id !== id);
    if (filtered.length === existing.length) {
      throw new Error('Customer not found.');
    }
    writeCustomers(filtered);
  },
};
