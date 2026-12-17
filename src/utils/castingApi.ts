import { AxiosError } from 'axios';
import { axiosInstance } from './axiosInstance';

// ─── Create ─────────────────────────────────────────────────────────────────

export interface CastingMaterialInput {
  product_name: string;
  selected_items: string[];
  layer_mm?: number;
  material_layers_mm?: Record<string, number>;
  base_product_id?: string;
  custom_size?: {length: string; width: string; height: string};
  material_quantities?: Record<string, string>;
  materials_reviewed?: boolean;
}

export interface CastingMaterialPreview {
  product_name: string;
  materials: {
    material_id: string;
    material_name: string;
    unit: string;
    layer_mm: number | null;
    quantity_per_unit: number;
    cost_per_unit: number;
    rate: number;
    calculation: 'formula' | 'manual_review';
  }[];
}

export async function previewCastingMaterials(payload: CastingMaterialInput, signal: AbortSignal) {
  const { data } = await axiosInstance.post<CastingMaterialPreview>(
    '/api/casting/preview-materials/', payload, { signal },
  );
  return data;
}

export interface CreateCastingPayload extends CastingMaterialInput {
  username: string;
  labour_cost: number;
  transport_cost: number;
  other_cost: number;
  wastage_percent: number;
  group_id: string;
}

export interface CreateCastingResponse {
  layer_mm?: number;
  material_layers_mm?: Record<string,number>;
  manual_review_material_ids?: string[];
  message: string;
  product_id: string;
  product_name: string;
  stock_needed: { [material_name: string]: string };
  max_produce: number;
  production_cost_breakdown: { [material_name: string]: string };
  cost_basis?: string;
  cost_missing_material_ids?: string[];
  production_cost_total: number;
  wastage_percent: number;
  wastage_amount: number;
  labour_cost: number;
  transport_cost: number;
  other_cost: number;
  total_cost: number;
  group_id?: string;
  group_name?: string;
}

export async function createCastingProduct(
  payload: CreateCastingPayload
): Promise<CreateCastingResponse> {
  try {
    const response = await axiosInstance.post<CreateCastingResponse>('/api/casting/create/', payload);
    return response.data;
  } catch (error) {
    if (error instanceof AxiosError) {
      throw new Error(
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        'Failed to create casting product'
      );
    }
    throw error;
  }
}

// ─── View / List ─────────────────────────────────────────────────────────────

export interface CastingProductResponse {
  cost_basis?: string;
  cost_missing_material_ids?: string[];
  layer_mm?: number;
  material_layers_mm?: Record<string,number>;
  manual_review_material_ids?: string[];
  is_custom_production_record?: boolean;
  production_status?: string;
  source_product_name?: string;
  catalogue_product_id?: string;
  catalogue_product_code?: string;
  catalogue_group_id?: string;
  custom_size?: {length: number; width: number; height: number};
  quantity_produced?: number;
  production_entry_total_cost?: number;

  product_id: string;
  product_name: string;
  /** Keys are material names, values are quantity strings */
  stock_needed: { [material_name: string]: string };
  max_produce?: number;
  production_cost_breakdown?: { [material_name: string]: string };
  production_cost_total?: number;
  wastage_percent: number;
  wastage_amount: number;
  labour_cost: number;
  transport_cost: number;
  other_cost: number;
  total_cost: number;
  created_at: string;
  group_id?: string;
  group_name?: string;
}

export interface ViewCastingsResponse {
  products?: CastingProductResponse[];
  items?: CastingProductResponse[];
  data?: { products?: CastingProductResponse[]; items?: CastingProductResponse[] } | CastingProductResponse[];
  results?: CastingProductResponse[];
}

const extractCastingProducts = (
  payload: ViewCastingsResponse | CastingProductResponse[] | undefined
): CastingProductResponse[] => {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.products)) return payload.products;
  if (Array.isArray(payload.items)) return payload.items;
  if (Array.isArray(payload.results)) return payload.results;
  if (payload.data) {
    if (Array.isArray(payload.data)) return payload.data;
    if (Array.isArray((payload.data as any).products)) return (payload.data as any).products;
    if (Array.isArray((payload.data as any).items)) return (payload.data as any).items;
  }
  return [];
};

export async function viewCastings(): Promise<CastingProductResponse[]> {
  try {
    const response = await axiosInstance.get<ViewCastingsResponse | CastingProductResponse[]>('/api/casting/list/');
    return extractCastingProducts(response.data);
  } catch (error) {
    if (error instanceof AxiosError) {
      throw new Error(
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        'Failed to fetch casting products'
      );
    }
    throw error;
  }
}

// ─── Update (quantity-only edit) ─────────────────────────────────────────────

export interface UpdateCastingPayload {
  product_id: string;
  /** Keys are material names, values are updated quantities (numbers) */
  stock_needed: { [material_name: string]: number };
}

export interface UpdateCastingResponse {
  message: string;
  product_id: string;
  product_name: string;
  /** Returned quantities are numbers after an edit */
  stock_needed: { [material_name: string]: number };
  max_produce: number;
  production_cost_breakdown: { [material_name: string]: number };
  production_cost_total: number;
  wastage_percent: number;
  wastage_amount: number;
  labour_cost: number;
  transport_cost: number;
  other_cost: number;
  total_cost: number;
}

export async function updateCastingQuantities(
  payload: UpdateCastingPayload
): Promise<UpdateCastingResponse> {
  try {
    const response = await axiosInstance.post<UpdateCastingResponse>(
      '/api/casting/edit-raw-materials/',
      payload
    );
    return response.data;
  } catch (error) {
    if (error instanceof AxiosError) {
      throw new Error(
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        'Failed to update casting quantities'
      );
    }
    throw error;
  }
}

// ─── Move to Production ───────────────────────────────────────────────────────

export interface MoveToProductionPayload {
  operation: string;
  product_id: string;
  group_id: string;
  username: string;
}

export interface MoveToProductionResponse {
  message: string;
}

export async function moveToProduction(
  payload: MoveToProductionPayload
): Promise<MoveToProductionResponse> {
  try {
    const response = await axiosInstance.post<MoveToProductionResponse>('/api/casting/move-to-production/', payload);
    return response.data;
  } catch (error) {
    if (error instanceof AxiosError) {
      throw new Error(
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        'Failed to move casting product to production'
      );
    }
    throw error;
  }
}

// ─── Delete ───────────────────────────────────────────────────────────────────

export interface DeleteCastingPayload {
  operation: string;
  product_id: string;
  username: string;
}

export interface DeleteCastingResponse {
  message: string;
}

export async function deleteCastingProduct(
  payload: DeleteCastingPayload
): Promise<DeleteCastingResponse> {
  try {
    const response = await axiosInstance.post<DeleteCastingResponse>('/api/casting/delete/', payload);
    return response.data;
  } catch (error) {
    if (error instanceof AxiosError) {
      throw new Error(
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        'Failed to delete casting product'
      );
    }
    throw error;
  }
}

export interface SavedCatalogueVariant {
  product_id: string;
  product_code: string;
  product_name: string;
  group_id: string;
}

export async function moveCustomToProducts(productId: string): Promise<SavedCatalogueVariant> {
  try {
    const { data } = await axiosInstance.post<SavedCatalogueVariant>(
      '/api/casting/move-custom-to-products/', { product_id: productId },
    );
    return data;
  } catch (error) {
    if (error instanceof AxiosError) {
      throw new Error(error.response?.data?.error || 'Unable to move this custom size to Products.');
    }
    throw error;
  }
}
