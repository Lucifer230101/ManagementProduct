import { api } from './api';
import type { Product, PaginatedResponse, ApiResponse } from '@/types';

export interface ProductPayload {
  name: string;
  description?: string;
  price: number;
  categoryId?: string | null;
  category?: string;
  stock: number;
  imageUrl?: string | null;
}

export const productService = {
  getAll: (page = 1, limit = 10, search = '') => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (search.trim()) params.set('search', search.trim());
    return api.get<PaginatedResponse<Product>>(`/products?${params.toString()}`);
  },
  getById: (id: string) =>
    api.get<ApiResponse<Product>>(`/products/${id}`),
  create: (data: ProductPayload) =>
    api.post<ApiResponse<Product>>('/products', data),
  update: (id: string, data: Partial<ProductPayload>) =>
    api.put<ApiResponse<Product>>(`/products/${id}`, data),
  delete: (id: string) =>
    api.delete<ApiResponse<null>>(`/products/${id}`),
};
