import { apiClient } from './api';

// Types
export interface ProductionRecord {
    id?: string;
    date: string;
    shift: string;
    machine_id: string;
    operator_name: string;
    product_name: string;
    cycle_time: number;
    planned_qty: number;
    actual_qty: number;
    rejected_qty: number;
    efficiency: number;
    downtime_minutes: number;
    remarks?: string;
    mrp?: number | null;
    status?: string;
}

import { ProductionResponse } from '../types/index';

export interface CreditNoteReversalResponse {
    message: string;
    credit_note_id: string;
    product_id: string;
    product_name: string;
    quantity_reversed: number;
    raw_materials_restored: Array<{
        material_id: string;
        material_name: string;
        quantity_restored: number | string;
    }>;
    raw_materials_excluded?: Array<{
        material_id: string;
        material_name: string;
        quantity_not_restored: number | string;
    }>;
    reversed_at: string;
}

export interface CreditNoteMaterialPreview {
    product_id: string;
    product_name: string;
    raw_materials: Array<{
        material_id: string;
        material_name: string;
        quantity_to_restore: number | string;
        current_stock: number | string;
        exists_in_inventory: boolean;
    }>;
}

export interface CreditNoteUndoResponse {
    message: string;
    credit_note_id: string;
    product_id: string;
    product_name: string;
    raw_materials_removed: Array<{
        material_id: string;
        material_name: string;
        quantity_removed: number | string;
    }>;
    undone_at: string;
}

export interface ReplacementReturn {
    caseId: string; saleId: string; saleReferenceId: string; saleDate: string; billNo: string;
    productId: string; productName: string; replacementProductName: string; unitNumber: number;
    customerName: string; customerPhone: string; customerAddress: string; outletId: string; godownId: string;
  returnRoute?: 'DIRECT_FACTORY' | null;
    reason: string; inspectionNotes: string; returnStatus: string; creditNoteId?: string; processingStatus?: string;
}

export interface CreditNoteSummary {
    credit_note_id: string;
    product_id: string;
    product_name: string;
    quantity_reversed: number;
    raw_materials_restored: CreditNoteReversalResponse['raw_materials_restored'];
    reversed_at: string;
    created_by?: string;
    after_sales?: ReplacementReturn;
}

// Production API wrappers
export const productionApi = {
    create: (data: Omit<ProductionRecord, 'id'>) => {
        return apiClient.post<ProductionResponse>('/api/production/create/', {
            operation: 'CreateProduction',
            ...data
        });
    },

    update: (data: ProductionRecord) => {
        return apiClient.post<ProductionResponse>('/api/production/update/', {
            operation: 'UpdateProduction',
            ...data
        });
    },

    alter: (data: any) => {
        return apiClient.post<ProductionResponse>('/api/production/alter/', {
            operation: 'AlterProduction',
            ...data
        });
    },

    updateDetails: (data: any) => {
        return apiClient.post<ProductionResponse>('/api/production/update-details/', {
            operation: 'UpdateProductionDetails',
            ...data
        });
    },

    list: () => {
        return apiClient.get<ProductionListResponse>('/api/production/list/');
    },

    push: (data: { product_id: string; quantity: number; username: string; production_cost_per_unit?: number }) => {
        return apiClient.post<ProductionResponse>('/api/production/push/', data);
    },

    pushCustom: (data:Record<string,unknown>,key:string) => apiClient.post<ProductionResponse>('/api/production/custom/push/',data,{headers:{'Idempotency-Key':key}}),

    getDailyDispatch: (date: string) => {
        return apiClient.post('/api/reports/production/list-of-undo/', {
            date
        });
    },

    undo: (data: { push_id: string; username: string }) => {
        return apiClient.post<ProductionResponse>('/api/production/undo/', data);
    },

    replacementReturns: () => apiClient.get<{returns: ReplacementReturn[]}>('/api/production/credit-note/replacement-returns/'),
    receiveReplacementReturn: (caseId: string, notes: string) => apiClient.post('/api/production/credit-note/replacement-returns/', {caseId, notes}),

    creditNoteMaterials: (productId: string) => {
        return apiClient.get<CreditNoteMaterialPreview>('/api/production/credit-note/materials/', {
            params: { product_id: productId },
        });
    },

    creditNoteReversal: (productId: string, excludedMaterialIds: string[], idempotencyKey: string, caseId?: string) => {
        return apiClient.post<CreditNoteReversalResponse>(
            '/api/production/credit-note/reversal/',
            { product_id: productId, excluded_material_ids: excludedMaterialIds, ...(caseId ? {after_sales_case_id: caseId} : {}) },
            { headers: { 'Idempotency-Key': idempotencyKey } },
        );
    },

    undoCreditNoteReversal: (creditNoteId: string, idempotencyKey: string) => {
        return apiClient.post<CreditNoteUndoResponse>(
            '/api/production/credit-note/undo/',
            { credit_note_id: creditNoteId },
            { headers: { 'Idempotency-Key': idempotencyKey } },
        );
    },

    listCreditNoteReversals: () => {
        return apiClient.get<{ credit_notes: CreditNoteSummary[] }>('/api/production/credit-note/reversals/');
    },

    dailyReport: (date: string) => {
        return apiClient.post('/api/production/daily/', {
            operation: 'GetDailyProduction',
            date
        });
    },

    weeklyReport: (startDate: string, endDate: string) => {
        return apiClient.post('/api/production/weekly/', {
            operation: 'GetWeeklyProduction',
            start_date: startDate,
            end_date: endDate
        });
    },

    monthlyReport: (month: string) => {
        return apiClient.post('/api/production/monthly/', {
            operation: 'GetMonthlyProduction',
            month
        });
    },

    // Admin only endpoints
    delete: (id: string) => {
        return apiClient.post<ProductionResponse>('/api/production/delete/', {
            operation: 'DeleteProduction',
            id
        });
    },

    deletePush: (id: string) => {
        return apiClient.post<ProductionResponse>('/api/production/delete-push/', {
            operation: 'DeletePushProduction',
            id
        });
    },

    deleteProduct: (productId: string) => {
        return apiClient.post<ProductionResponse>('/api/stock/products/delete/', {
            product_id: productId
        });
    }
};

// ─── Product Groups ────────────────────────────────────────────────────────
// Dedicated group service for organizing products into Product Groups.
// Lives alongside productionApi since groups are a Production-module concept.

/** Raw product shape as returned by /api/production/list/ */
export interface ProductionProduct {
    product_code?: string;
    product_id: string;
    product_name: string;
    inventory?: string | number;
    materials?: Array<{
        item_name?: string;
        unit?: string;
        item_id?: string;
        quantity?: number;
        required_qty?: number;
        group_chain?: string[];
    }>;
    stock_details?: Array<{
        item_name?: string;
        unit?: string;
        item_id?: string;
        quantity?: number;
        required_qty?: number;
        group_chain?: string[];
    }>;
    stock_needed?: Record<string, string | number>;
    production_cost_total?: number;
    production_cost_breakdown?: Record<string, string | number>;
    max_produce?: number;
    original_max_produce?: number;
    total_cost?: number;
    wastage_percent?: number;
    wastage_amount?: number;
    labour_cost?: number;
    transport_cost?: number;
    other_cost?: number;
    remarks?: string;
    mrp?: number | null;
    created_at?: string;
    group_id?: string | null;
    group_name?: string | null;
}

/** A single grouped section inside the /api/production/list/ response */
export interface ProductionGroup {
    parent_id?: string | null;
    group_kind?: string;
    group_id: string | null;
    group_name: string;
    product_count: number;
    products: ProductionProduct[];
}

/** Full response shape from /api/production/list/ */
export interface ProductionListResponse {
    grouped_products: ProductionGroup[];
    all_products: ProductionProduct[];
    total_products: number;
}

/** A selectable production group, as returned by /api/production/groups/names/ */
export interface ProductGroup {
    outlet_availability?: import('./productAvailability').Availability;
    parent_id?: string | null;
    group_kind?: string;
    group_id: string;
    name: string;
}

export interface GetGroupsResponse {
    groups: ProductGroup[];
    message?: string;
}

export interface CreateGroupResponse {
    message: string;
    group_id: string;
    name: string;
}

export interface MoveProductResponse {
    message: string;
    product_id: string;
    group_id: string;
}

export interface DeleteGroupResponse {
    message: string;
    group_id: string;
    name: string;
}

export const productGroupApi = {
    // Lightweight list of group id/name pairs for populating group selectors.
    // Returns { groups: [{ group_id, name }] } — far cheaper than deriving
    // names from the full production list.
    getGroups: () => {
        return apiClient.get<GetGroupsResponse>('/api/production/groups/names/');
    },

    getHierarchy: () => apiClient.get<GetGroupsResponse>('/api/production/groups/list/'),
    moveGroup: (groupId: string, parentId: string) => apiClient.post('/api/production/groups/move/', {group_id: groupId, parent_id: parentId}),
    createGroup: (name: string, parentId: string) => {
        return apiClient.post<CreateGroupResponse>('/api/production/groups/create/', {
            name, parent_id: parentId
        });
    },

    transferProducts: (productIds: string[], targetGroupId: string, sourceGroupId: string | null) => apiClient.post<{moved_product_ids:string[];already_in_target_ids:string[];processed_product_ids:string[];moved_count:number}>('/api/production/groups/transfer-products/', {product_ids:productIds, target_group_id:targetGroupId, source_group_id:sourceGroupId}),

    moveProduct: (productId: string, targetGroupId: string, sourceGroupId: string | null) => {
        return apiClient.post<MoveProductResponse>('/api/production/groups/move-product/', {
            product_id: productId,
            target_group_id: targetGroupId,
            source_group_id: sourceGroupId,
        });
    },

    deleteGroup: (groupId: string) => {
        return apiClient.post<DeleteGroupResponse>('/api/production/groups/delete/', {
            group_id: groupId
        });
    }
};
