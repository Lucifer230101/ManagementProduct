import { api } from '../api';
import type { ApiResponse, Category } from '@/types';

export interface CategoryPayload {
  name: string;
  description?: string;
}

export const categoryService = {
  getCategories: () => api.get<ApiResponse<Category[]>>('/categories'),
  createCategory: (payload: CategoryPayload) =>
    api.post<ApiResponse<Category>>('/categories', payload),
  updateCategory: (id: string, payload: Partial<CategoryPayload>) =>
    api.put<ApiResponse<Category>>(`/categories/${id}`, payload),
  deleteCategory: (id: string) =>
    api.delete<ApiResponse<null>>(`/categories/${id}`),
};
