import ProductCode from '../components/ProductCode';
import {usesDensityLayer,layerOverrides} from '../utils/materialLayers';
import GroupedProductList, { ProductGroupOptions } from '../components/GroupedProductList';
import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Plus, Search, Loader2, X, RefreshCw, Pencil, Trash2,
  Package, ChevronRight, AlertCircle, CheckCircle2, Lock, ArrowRight
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useProducts } from '../contexts/ProductContext';
import {
  createCastingProduct,
  previewCastingMaterials,
  type CastingMaterialInput,
  type CastingMaterialPreview,
  viewCastings,
  CastingProductResponse,
  moveToProduction,
  moveCustomToProducts,
  deleteCastingProduct,
  updateCastingQuantities,
} from '../utils/castingApi';
import { apiClient } from '../utils/api';
import { productGroupApi, ProductGroup } from '../utils/productionApi';
import { formatApiDate } from '../utils/dateUtils';
import { RawMaterial } from '../types';
import { CostingSkeleton } from '../components/skeletons/CostingSkeleton';
import DeleteConfirmationDialog from '../components/DeleteConfirmationDialog';
import MaterialCostLine from '../components/MaterialCostLine';
import type {CostMaterial} from '../utils/materialCost';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatMoney = (amount: number | string | undefined | null): string => {
  const num = parseFloat(String(amount ?? 0));
  return `₹${(Number.isFinite(num) ? num : 0).toFixed(2)}`;
};

const parseQty = (val: string | number): number => {
  const n = parseFloat(String(val));
  return Number.isFinite(n) ? n : 0;
};

// ─── Costing Card ─────────────────────────────────────────────────────────────

interface CostingCardProps {
  product: CastingProductResponse;
  materials:CostMaterial[];
  groups?: {id: string; name: string}[];
  onMove: (id: string, groupId: string) => void;
  onMoveToProducts?: (id: string) => void;
  onEdit: (product: CastingProductResponse) => void;
  onDelete: (id: string, name: string) => void;
  isMoving?: boolean;
}

const CostingCard: React.FC<CostingCardProps> = ({
  product, materials, groups = [], onMove, onMoveToProducts, onEdit, onDelete, isMoving = false,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [showGroupChoice, setShowGroupChoice] = useState(false);
  const [chosenGroup, setChosenGroup] = useState('');
  const savedGroup = groups.find(group => group.id === product.group_id);
  const materialEntries = Object.entries(product.stock_needed ?? {});
  const visibleMaterials = expanded ? materialEntries : materialEntries.slice(0, 4);

  return (
    <div className="min-w-0 bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col transition-shadow hover:shadow-md">
      {!!product.manual_review_material_ids?.length && <p role="alert" className="p-4 bg-amber-50 text-amber-900">Review quantities: KG materials without density keep their manual quantities. {product.manual_review_material_ids.map(id => materials.find(m => m.id === id)?.name || id).join(', ')}</p>}
      {/* Card Header */}
      <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 break-words">
            <h3 className="text-lg font-bold text-white leading-tight">{product.product_name}{product.catalogue_product_code && <small className="ml-1 whitespace-nowrap">({product.catalogue_product_code})</small>}</h3>
            <p className="text-orange-100 text-xs mt-0.5">
              Created: {formatApiDate(product.created_at, 'd MMM yyyy')}
            </p>
          </div>
          <span className="bg-white/20 text-white text-xs font-semibold px-2.5 py-1 rounded-full">{product.is_custom_production_record ? (product.production_status === 'ACTIVE' ? 'Already pushed to production' : product.production_status === 'UNDONE' ? 'Production undone' : 'Production status unavailable') : 'Draft'}</span>
        </div>
      </div>

      {/* Body */}
      <div className="grid gap-4 p-4 sm:px-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-x-6">
        {product.is_custom_production_record && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-gray-700 space-y-1 md:col-span-2">
            <p className="font-semibold">Custom-size production</p>
            <p>Original product: {product.source_product_name}</p>
            <p>Custom size: {product.custom_size?.length} × {product.custom_size?.width} × {product.custom_size?.height} inches</p>
            <p>Quantity produced: {product.quantity_produced}</p>
            <p>Production total: {formatMoney(product.production_entry_total_cost)}</p>
            <p className="text-xs">Saved material quantities below are per finished unit. {product.production_status === 'ACTIVE' ? 'Materials have already been deducted from stock.' : product.production_status === 'UNDONE' ? 'This production was undone; materials were restored.' : 'Check production history for the current stock deduction status.'}</p>
          </div>
        )}
        {/* Materials — Backend Calculated */}
        <div className="min-w-0 space-y-3">
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Materials</span>
              <span className="text-xs text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded font-medium">{product.is_custom_production_record ? 'Saved calculation' : 'Current material rates'}</span>
            </div>
            {materialEntries.length === 0 ? (
              <p className="text-sm text-gray-400 italic">No materials calculated</p>
            ) : (
              <div className="space-y-1">
                {visibleMaterials.map(([name, qty]) => (
                  <MaterialCostLine key={name} materialKey={name} quantity={qty} amount={product.production_cost_breakdown?.[name]} layerMm={product.material_layers_mm?.[name]} materials={materials}/>
                ))}
                {materialEntries.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setExpanded(!expanded)}
                    className="text-xs text-amber-600 hover:text-amber-700 font-semibold mt-1 flex items-center gap-0.5"
                  >
                    {expanded ? 'Show less' : `+${materialEntries.length - 4} more`}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Max Producible */}
          {product.max_produce !== undefined && (
            <div className="flex items-center justify-between bg-green-50 rounded-lg px-3 py-2">
              <span className="text-xs font-semibold text-green-700">Max Producible</span>
              <span className="text-sm font-bold text-green-800">{product.max_produce.toLocaleString('en-IN')}</span>
            </div>
          )}

          <p className="text-xs text-gray-500">{product.is_custom_production_record ? 'Rates shown are those used in this saved production. Current purchase rates may differ.' : 'This estimate uses current material rates. Completed production records keep their saved costs.'}</p>
          {!!product.cost_missing_material_ids?.length && <p role="alert" className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Estimate incomplete: {product.cost_missing_material_ids.length} required material(s) are missing from inventory. Review the materials before production.</p>}
        </div>
        {/* Cost Breakdown */}
        <div className="min-w-0 border-t border-gray-200 pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Cost Breakdown</p>
          <div className="space-y-1 text-sm text-gray-600">
            <div className="flex justify-between">
              <span>Materials</span><span className="font-medium">{formatMoney(product.production_cost_total)}</span>
            </div>
            <div className="flex justify-between">
              <span>Labour</span><span className="font-medium">{formatMoney(product.labour_cost)}</span>
            </div>
            <div className="flex justify-between">
              <span>Transport</span><span className="font-medium">{formatMoney(product.transport_cost)}</span>
            </div>
            <div className="flex justify-between">
              <span>Other</span><span className="font-medium">{formatMoney(product.other_cost)}</span>
            </div>
            <div className="flex justify-between text-red-600">
              <span>Wastage ({product.wastage_percent}%)</span>
              <span className="font-medium">{formatMoney(product.wastage_amount)}</span>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-dashed border-gray-200 flex flex-wrap justify-between items-center gap-2">
            <span className="font-bold text-gray-700">{product.is_custom_production_record ? 'Cost per finished unit' : 'Total Est. Cost'}</span>
            <span className="text-xl font-bold text-green-600">{product.cost_missing_material_ids?.length ? 'Incomplete' : formatMoney(product.total_cost)}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      {product.is_custom_production_record && (product.catalogue_product_id ? (
        <p className="px-5 pb-4 text-sm font-semibold text-green-700">Saved to Products</p>
      ) : product.production_status === 'ACTIVE' && onMoveToProducts && (
        <div className="px-5 pb-4">
          <button
            type="button"
            disabled={isMoving}
            onClick={() => onMoveToProducts(product.product_id)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60 sm:w-auto"
          >
            {isMoving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            {isMoving ? 'Saving…' : 'Move to Products'}
          </button>
        </div>
      ))}
      {!product.is_custom_production_record && showGroupChoice && (
        <label className="mx-5 mb-3 grid gap-1 text-sm font-medium text-gray-700">
          Production subgroup
          <select className="rounded border p-2" value={chosenGroup} disabled={isMoving}
            onChange={event => setChosenGroup(event.target.value)}>
            <option value="">Choose a subgroup</option>
            {groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select>
        </label>
      )}
      {!product.is_custom_production_record && <div className="px-5 pb-4 pt-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          onClick={() => {
            const groupId = showGroupChoice ? chosenGroup : savedGroup?.id;
            if (groupId) onMove(product.product_id, groupId);
            else setShowGroupChoice(true);
          }}
          disabled={isMoving || (showGroupChoice && !chosenGroup)}
          className={`col-span-1 flex items-center justify-center gap-1 py-2 bg-green-600 hover:bg-green-700 text-white text-xs font-semibold rounded-lg transition-colors shadow-sm ${isMoving ? 'opacity-75 cursor-not-allowed' : ''}`}
        >
          {isMoving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowRight className="h-3.5 w-3.5" />}
          {isMoving ? 'Moving' : 'Produce'}
        </button>
        <button
          onClick={() => onEdit(product)}
          className="col-span-1 flex items-center justify-center gap-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg transition-colors shadow-sm"
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit Qty
        </button>
        <button
          onClick={() => onDelete(product.product_id, product.product_name)}
          className="col-span-1 flex items-center justify-center gap-1 py-2 border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold rounded-lg transition-colors"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </button>
      </div>}
    </div>
  );
};

// ─── Edit Quantities Modal ────────────────────────────────────────────────────

interface EditQtyModalProps {
  product: CastingProductResponse;
  onClose: () => void;
  onSuccess: (updatedProduct: CastingProductResponse) => void;
}

const EditQtyModal: React.FC<EditQtyModalProps> = ({ product, onClose, onSuccess }) => {
  const [quantities, setQuantities] = useState<{ [name: string]: string }>(() => {
    const init: { [name: string]: string } = {};
    Object.entries(product.stock_needed ?? {}).forEach(([name, qty]) => {
      init[name] = String(parseQty(qty));
    });
    return init;
  });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Group state — decoupled from material quantities so editing/moving a group
  // never touches material or costing logic below.
  const [availableGroups, setAvailableGroups] = useState<ProductGroup[]>([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState(false);
  const [groupError, setGroupError] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState(product.group_id ?? '');

  useEffect(() => {
    const fetchGroups = async () => {
      setIsLoadingGroups(true);
      try {
        const response = await productGroupApi.getGroups();
        const data = response.data;
        const groupsArray = Array.isArray(data) ? data : (data?.groups || []);
        setAvailableGroups(groupsArray);
      } catch {
        setGroupError('Failed to load product groups');
      } finally {
        setIsLoadingGroups(false);
      }
    };
    fetchGroups();
  }, []);

  const currentGroupName =
    availableGroups.find(g => g.group_id === product.group_id)?.name ??
    product.group_name ??
    null;

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const stockNeeded: { [name: string]: number } = {};
      Object.entries(quantities).forEach(([name, val]) => {
        stockNeeded[name] = parseQty(val);
      });

      // New API — no operation or username required
      const response = await updateCastingQuantities({
        product_id: product.product_id,
        stock_needed: stockNeeded,
      });

      // Build fully updated product from the rich API response
      // response.stock_needed has numbers, cast to string map for CastingProductResponse
      const updatedStockNeeded: { [name: string]: string } = {};
      Object.entries(response.stock_needed).forEach(([name, qty]) => {
        updatedStockNeeded[name] = String(qty);
      });

      let updatedProduct: CastingProductResponse = {
        ...product,
        stock_needed: updatedStockNeeded,
        max_produce: response.max_produce,
        production_cost_breakdown: Object.fromEntries(
          Object.entries(response.production_cost_breakdown).map(([k, v]) => [k, String(v)])
        ),
        production_cost_total: response.production_cost_total,
        wastage_percent: response.wastage_percent,
        wastage_amount: response.wastage_amount,
        labour_cost: response.labour_cost,
        transport_cost: response.transport_cost,
        other_cost: response.other_cost,
        total_cost: response.total_cost,
      };

      // If the group was changed, move the product via the dedicated
      // group endpoint — kept separate from the quantities/costing update.
      if (selectedGroupId && selectedGroupId !== (product.group_id ?? '')) {
        const moveResponse = await productGroupApi.moveProduct(product.product_id, selectedGroupId);
        const movedGroupId = moveResponse.data?.group_id ?? selectedGroupId;
        updatedProduct = {
          ...updatedProduct,
          group_id: movedGroupId,
          group_name: availableGroups.find(g => g.group_id === movedGroupId)?.name ?? updatedProduct.group_name,
        };
      }

      onSuccess(updatedProduct);
    } catch (err: any) {
      setError(err.message || 'Failed to update quantities');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Edit Material Quantities</h2>
            <p className="text-sm text-gray-500 mt-0.5">{product.product_name}<ProductCode productId={product.product_id} /></p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        {/* Info Banner */}
        <div className="mx-6 mt-4 flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5">
          <Lock className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
          <p className="text-xs text-amber-700 font-medium">
            Only material quantities can be adjusted. Material selection and product structure are locked.
          </p>
        </div>

        {/* Quantity Inputs */}
        <div className="overflow-y-auto flex-1 px-6 py-4 space-y-3">
          {error && (
            <div className="flex items-start gap-2 bg-red-50 border-l-4 border-red-500 rounded-lg px-3 py-2.5">
              <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Group — current group display + change selector */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">Group</label>
            {groupError && (
              <div className="flex items-start gap-2 bg-red-50 border-l-4 border-red-500 rounded-lg px-3 py-2 mb-2">
                <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                <p className="text-xs text-red-700">{groupError}</p>
              </div>
            )}
            {currentGroupName && !isLoadingGroups && (
              <p className="text-xs text-gray-500 mb-1.5">
                Current group: <span className="font-semibold text-gray-700">{currentGroupName}</span>
              </p>
            )}
            <select
              className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all font-medium bg-white disabled:opacity-60 disabled:cursor-not-allowed"
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              disabled={isLoadingGroups}
              aria-label="Change product group"
            >
              <option value="">
                {isLoadingGroups ? 'Loading groups…' : 'No group'}
              </option>
              {availableGroups.map(group => (
                <option key={group.group_id} value={group.group_id}>
                  {group.name}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-gray-50 rounded-xl divide-y divide-gray-100">
            {Object.entries(quantities).map(([name, qty]) => (
              <div key={name} className="flex items-center justify-between px-4 py-3 gap-4">
                <span className="text-sm font-medium text-gray-800 flex-1 truncate" title={name}>{name}</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={qty}
                  onChange={(e) => setQuantities(prev => ({ ...prev, [name]: e.target.value }))}
                  className="w-28 px-3 py-1.5 border-2 border-gray-300 rounded-lg text-center text-sm font-bold focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                  aria-label={`Quantity for ${name}`}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3">
          <button onClick={onClose} className="px-5 py-2.5 border border-gray-300 rounded-xl text-gray-700 font-semibold hover:bg-gray-50 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className={`px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors flex items-center gap-2 shadow-sm ${isSaving ? 'opacity-75 cursor-not-allowed' : ''}`}
          >
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Create Drawer ────────────────────────────────────────────────────────────

interface CreateDrawerProps {
  username: string;
  onClose: () => void;
  onSuccess: (product: CastingProductResponse) => void;
}

const CreateDrawer: React.FC<CreateDrawerProps> = ({ username, onClose, onSuccess }) => {
  const { products: catalogue } = useProducts();
  const [baseProductId, setBaseProductId] = useState('');
  const [previewResult, setPreviewResult] = useState<{ input: CastingMaterialInput; data: CastingMaterialPreview } | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [reviewed, setReviewed] = useState(false);
  const [size, setSize] = useState({ length: '', width: '', height: '' });
  const [productName, setProductName] = useState('');
  const [labourCost, setLabourCost] = useState('');
  const [transportCost, setTransportCost] = useState('');
  const [otherCost, setOtherCost] = useState('');
  const [wastagePercent, setWastagePercent] = useState('');
  const [layerMm, setLayerMm] = useState('25');
  const [materialLayers,setMaterialLayers]=useState<Record<string,string>>({});

  const [availableMaterials, setAvailableMaterials] = useState<RawMaterial[]>([]);
  const [isLoadingMaterials, setIsLoadingMaterials] = useState(false);
  const [materialSearch, setMaterialSearch] = useState('');
  const [selectedItems, setSelectedItems] = useState<string[]>([]); // raw-material IDs

  const [availableGroups, setAvailableGroups] = useState<ProductGroup[]>([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [groupError, setGroupError] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any | null>(null); // holds the create response to show calculated qtys

  // Fetch materials on mount
  useEffect(() => {
    const fetchMaterials = async () => {
      setIsLoadingMaterials(true);
      try {
        const response = await apiClient.post('/api/stock/inventory/', {});
        const data = response.data;
        const inventoryArray = Array.isArray(data) ? data : (data.inventory || data.data?.inventory || []);
        if (Array.isArray(inventoryArray)) {
          const formatted: RawMaterial[] = inventoryArray.map((item: any) => ({
            id: item.item_id,
            name: item.name,
            quantity: item.quantity,
            unit: item.unit,
            density: item.density,
            cost: parseFloat(item.cost_per_unit) || 0,
            available: item.total_quantity,
            minStockLimit: item.stock_limit,
            defectiveQuantity: item.defective,
            created_at: item.created_at || new Date().toISOString(),
          }));
          setAvailableMaterials(formatted);
        }
      } catch {
        setError('Failed to load inventory materials');
      } finally {
        setIsLoadingMaterials(false);
      }
    };
    fetchMaterials();
  }, []);

  // Fetch product groups on mount
  useEffect(() => {
    const fetchGroups = async () => {
      setIsLoadingGroups(true);
      try {
        const response = await productGroupApi.getGroups();
        const data = response.data;
        const groupsArray = Array.isArray(data) ? data : (data?.groups || []);
        setAvailableGroups(groupsArray);
      } catch {
        setGroupError('Failed to load product groups');
      } finally {
        setIsLoadingGroups(false);
      }
    };
    fetchGroups();
  }, []);

  const tktMaterials = availableMaterials.filter(material => /\bTKT\b/i.test(material.name));
  const input = React.useMemo<CastingMaterialInput | null>(() => {
    const overrides = layerOverrides(materialLayers);
    if (!productName.trim() || !selectedItems.length || !layerOverrides({ default: layerMm }) || !overrides) return null;
    const values = Object.values(size);
    if (values.some(value => value.trim()) &&
        values.some(value => !value.trim() || !Number.isFinite(Number(value)) || Number(value) <= 0 || Number(value) > 1000)) return null;
    return {
      product_name: productName.trim(),
      custom_size: values.some(value => value.trim()) ? size : undefined,
      selected_items: selectedItems,
      layer_mm: Number(layerMm),
      material_layers_mm: overrides,
      base_product_id: baseProductId || undefined,
    };
  }, [productName, selectedItems, layerMm, materialLayers, baseProductId, size]);

  useEffect(() => {
    setPreviewResult(null);
    setPreviewError('');
    setReviewed(false);
    if (!input) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      previewCastingMaterials(input, controller.signal).then(data => {
        if (!controller.signal.aborted) setPreviewResult({ input, data });
      }).catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const server = error as { response?: { data?: { error?: string; message?: string } } };
        setPreviewError(server.response?.data?.error || server.response?.data?.message || 'Unable to calculate materials.');
      });
    }, 350);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [input]);

  const preview = previewResult?.input === input ? previewResult?.data : undefined;
  const materialCost = preview?.materials.reduce(
    (sum, line) => sum + parseQty(quantities[line.material_id] ?? line.quantity_per_unit) * line.rate, 0,
  ) ?? 0;
  const estimatedCost = materialCost * (1 + parseQty(wastagePercent) / 100)
    + parseQty(labourCost) + parseQty(transportCost) + parseQty(otherCost);
  const reviewedValues = preview?.materials.map(line => String(quantities[line.material_id] ?? line.quantity_per_unit)) ?? [];
  const validQuantities = reviewedValues.every(value => value.trim() && Number(value) >= 0 && Number(value) <= 1e9)
    && reviewedValues.some(value => Number(value) > 0);
  const canSave = Boolean(input && preview && selectedGroupId && reviewed && validQuantities);

  function selectBase(id: string) {
    setBaseProductId(id);
    setQuantities({});
    const base = catalogue.find(product => product.id === id);
    if (!base) return;
    setProductName(current => current.trim() || base.name);
    setSelectedItems(Object.keys(base.stockNeeded ?? {}));
    setMaterialLayers({});
    if (base.groupId) setSelectedGroupId(base.groupId);
  }

  const filteredMaterials = availableMaterials.filter(m =>
    m.name.toLowerCase().includes(materialSearch.toLowerCase())
  );

  function resetMaterialQuantity(id: string) {
    setQuantities(current => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  const toggleMaterial = (id: string) => {
    setSelectedItems(prev => prev.includes(id) ? prev.filter(key=>key!==id) : [...prev,id]);
    setMaterialLayers(current=>{const next={...current};delete next[id];return next;});
    resetMaterialQuantity(id);
  };

  const removeMaterial = (id: string) => {
    setSelectedItems(prev => prev.filter(key=>key!==id));
    setMaterialLayers(current=>{const next={...current};delete next[id];return next;});
    resetMaterialQuantity(id);
  };

  const handleSubmit = async () => {
    if (!productName.trim()) { setError('Product name is required'); return; }
    if (!selectedGroupId) { setError('Please select a group'); return; }
    if (selectedItems.length === 0) { setError('Select at least one material'); return; }

    setIsSaving(true);
    setError(null);
    setResult(null);

    try {
      if (!input || !preview || !canSave) throw new Error('Review and confirm the material quantities before creating.');
      const response = await createCastingProduct({
        ...input,
        materials_reviewed: true,
        material_quantities: Object.fromEntries(preview.materials.map((line, index) => [
          line.material_id, reviewedValues[index],
        ])),
        username,
        labour_cost: parseFloat(labourCost || '0'),
        transport_cost: parseFloat(transportCost || '0'),
        other_cost: parseFloat(otherCost || '0'),
        wastage_percent: parseFloat(wastagePercent || '0'),
        group_id: selectedGroupId,
      });

      // Show the calculated result before closing
      setResult(response);

      // Build a CastingProductResponse from the create response and notify parent
      const newProduct: CastingProductResponse = {
        product_id: response.product_id,
        product_name: response.product_name,
        stock_needed: response.stock_needed,
        manual_review_material_ids: response.manual_review_material_ids,
        layer_mm:response.layer_mm,
        material_layers_mm:response.material_layers_mm,
        max_produce: response.max_produce,
        production_cost_breakdown: response.production_cost_breakdown,
        production_cost_total: response.production_cost_total,
        wastage_percent: response.wastage_percent,
        wastage_amount: response.wastage_amount,
        labour_cost: response.labour_cost,
        transport_cost: response.transport_cost,
        other_cost: response.other_cost,
        total_cost: response.total_cost,
        created_at: new Date().toISOString(),
        group_id: response.group_id ?? selectedGroupId,
        group_name: availableGroups.find(g => g.group_id === selectedGroupId)?.name ?? response.group_name,
      };

      // Notify parent after a short display so user can see results
      setTimeout(() => { onSuccess(newProduct); }, 2500);
    } catch (err: any) {
      setError(err.message || 'Failed to create costing');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="absolute right-0 top-0 h-full w-full max-w-2xl bg-white shadow-2xl flex flex-col">

        {/* Drawer Header */}
        <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-6 py-5 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">Create New Costing</h2>
            <p className="text-orange-100 text-sm mt-0.5">Select materials — quantities are calculated by the system</p>
          </div>
          <button onClick={onClose} className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors">
            <X className="h-5 w-5 text-white" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Result panel — shown after successful creation */}
          {result && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <span className="font-bold text-green-800">Costing Created Successfully!</span>
              </div>
              <p className="text-sm text-green-700 mb-3">Required raw materials and their calculated costs:</p>
              {!!result.manual_review_material_ids?.length && <p role="alert" className="mb-3 text-amber-800">Review KG materials without density: enter or verify their quantities before production.</p>}
              <div className="space-y-1.5">
                {Object.entries(result.stock_needed ?? {}).map(([name, qty]) => (
                  <MaterialCostLine key={name} materialKey={name} quantity={qty} amount={result.production_cost_breakdown?.[name]} layerMm={result.material_layers_mm?.[name]} materials={availableMaterials}/>

                ))}
              </div>
              <div className="mt-3 pt-3 border-t border-green-200 flex justify-between">
                <span className="text-sm font-semibold text-green-700">Total Cost</span>
                <span className="text-lg font-bold text-green-800">{formatMoney(result.total_cost)}</span>
              </div>
              <p className="text-xs text-green-600 mt-2 text-center">Closing in a moment…</p>
            </div>
          )}

          {!result && (
            <>
              {error && (
                <div className="flex items-start gap-2 bg-red-50 border-l-4 border-red-500 rounded-lg px-4 py-3">
                  <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              )}

              <label className="block text-sm font-medium text-gray-800">Default layer thickness (mm)<input aria-label="Default layer thickness (mm)" type="number" min="0.01" max="1000" step="any" value={layerMm} onChange={e=>{setLayerMm(e.target.value);setQuantities(current=>Object.fromEntries(Object.entries(current).filter(([id])=>materialLayers[id]!==undefined || !availableMaterials.some(material=>material.id===id && usesDensityLayer(material)))));}} className="mt-1 block w-full rounded border p-2"/><span className="text-xs text-gray-600">Starts at 25 mm. Set a different thickness for individual KG materials below.</span></label>
              <label className="block text-sm font-medium text-gray-800">
                Base product (optional)
                <select className="mt-1 block w-full rounded border p-2" value={baseProductId} onChange={event => selectBase(event.target.value)}>
                  <option value="">Select a base recipe</option>
                  <ProductGroupOptions items={catalogue} id={product => product.id} name={product => product.name} />
                </select>
              </label>
              {/* Step 1 — Product Name */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Product / Costing Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g., SIVA MAT 75×60×6"
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all font-medium"
                  value={productName}
                  onChange={e => { setProductName(e.target.value); setQuantities({}); }}
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {([['length', 'Length'], ['width', 'Width'], ['height', 'Thickness']] as const).map(([key, label]) => (
                  <label key={key} className="grid gap-1 text-sm font-medium text-gray-800">
                    {label} (inches)
                    <input type="number" min="0.01" max="1000" step="any" value={size[key]}
                      onChange={event => {
                        setSize(current => ({ ...current, [key]: event.target.value }));
                        setQuantities({});
                      }}
                      className="min-w-0 rounded border p-2" />
                  </label>
                ))}
                <p className="text-xs text-gray-600 sm:col-span-3">Enter all three for a custom size, or use dimensions already in the product name.</p>
              </div>
              {/* Step 1b — Product Group */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Group <span className="text-red-500">*</span>
                </label>
                {groupError && (
                  <div className="flex items-start gap-2 bg-red-50 border-l-4 border-red-500 rounded-lg px-3 py-2 mb-2">
                    <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                    <p className="text-xs text-red-700">{groupError}</p>
                  </div>
                )}
                <select
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all font-medium bg-white disabled:opacity-60 disabled:cursor-not-allowed"
                  value={selectedGroupId}
                  onChange={e => setSelectedGroupId(e.target.value)}
                  disabled={isLoadingGroups}
                  aria-label="Select product group"
                >
                  <option value="">
                    {isLoadingGroups ? 'Loading groups…' : 'Select a group…'}
                  </option>
                  {availableGroups.map(group => (
                    <option key={group.group_id} value={group.group_id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 2 — Additional Costs */}
              <div>
                <p className="text-sm font-bold text-gray-700 mb-3">Costs & Overheads</p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Labour Cost (₹)', value: labourCost, setter: setLabourCost },
                    { label: 'Transport Cost (₹)', value: transportCost, setter: setTransportCost },
                    { label: 'Other Cost (₹)', value: otherCost, setter: setOtherCost },
                    { label: 'Wastage (%)', value: wastagePercent, setter: setWastagePercent },
                  ].map(({ label, value, setter }) => (
                    <div key={label}>
                      <label className="block text-xs font-semibold text-gray-500 mb-1">{label}</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="0"
                        className="w-full px-3 py-2.5 border-2 border-gray-300 rounded-lg focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all"
                        value={value}
                        onChange={e => setter(e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Step 3 — Material Selection */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-bold text-gray-700">
                    Select Materials <span className="text-red-500">*</span>
                  </p>
                  {selectedItems.length > 0 && (
                    <span className="text-xs bg-orange-100 text-orange-700 font-semibold px-2 py-0.5 rounded-full">
                      {selectedItems.length} selected
                    </span>
                  )}
                </div>

                {/* Info note — no quantity input */}
                <div className="flex items-center gap-2 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 mb-3">
                  <Lock className="h-4 w-4 text-blue-500 shrink-0" />
                  <p className="text-xs text-blue-700 font-medium">Material quantities update when you change the size, layer thickness, or selected materials.</p>
                </div>

                {tktMaterials.length > 0 && (
                  <div className="mb-3 space-y-2">
                    <p className="text-sm font-medium text-gray-800">TKT</p>
                    <div className="flex flex-wrap gap-2">
                      {tktMaterials.map(material => (
                        <button key={material.id} type="button" aria-pressed={selectedItems.includes(material.id)}
                          onClick={() => toggleMaterial(material.id)}
                          className={`rounded-lg border px-3 py-1.5 text-sm ${selectedItems.includes(material.id) ? 'border-orange-500 bg-orange-100' : 'bg-white'}`}>
                          {material.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {previewError && <p role="alert" className="mb-3 text-sm text-red-700">{previewError}</p>}
                {input && !preview && !previewError && <p role="status" className="mb-3 text-sm">Calculating materials…</p>}
                {preview && (
                  <div className="mb-4 space-y-2 rounded-lg border border-orange-200 p-3">
                    <h3 className="text-sm font-semibold">{preview.product_name} · Materials per finished unit</h3>
                    {preview.materials.map(line => (
                      <div key={line.material_id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div>
                          <div>{line.material_name}{line.layer_mm != null ? ` · ${line.layer_mm} mm` : ''}</div>
                          <small className="text-gray-600">{line.calculation === 'formula' ? 'Calculated' : 'Needs quantity review'}</small>
                        </div>
                        <label className="flex items-center gap-2">
                          <input aria-label={`${line.material_name} quantity per unit`} type="number" min="0" step="any"
                            value={quantities[line.material_id] ?? line.quantity_per_unit}
                            onChange={event => {
                              setQuantities(current => ({ ...current, [line.material_id]: event.target.value }));
                              setReviewed(false);
                            }}
                            className="w-24 rounded border px-2 py-1" />
                          {line.unit}
                        </label>
                      </div>
                    ))}
                    <p className="border-t border-orange-100 pt-2 text-sm font-semibold">
                      Estimated cost per finished unit {formatMoney(estimatedCost)}
                    </p>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" checked={reviewed} disabled={!validQuantities} onChange={event => setReviewed(event.target.checked)} />
                      I have checked the quantities, including materials without a formula.
                    </label>
                  </div>
                )}

                {/* Selected chips */}
                {selectedItems.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-3 p-3 bg-orange-50 border border-orange-100 rounded-xl">
                    {selectedItems.map(name => (
                      <span key={name} className="inline-flex items-center gap-1 bg-white border border-orange-200 text-orange-800 text-xs font-semibold px-2.5 py-1.5 rounded-full shadow-sm">
                        {availableMaterials.find(material=>material.id===name)?.name || name}
                        <button type="button" onClick={() => removeMaterial(name)} className="text-orange-400 hover:text-orange-600 ml-0.5">
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {selectedItems.length>0&&<section className="mb-4 space-y-3" aria-label="Selected material thicknesses"><h3 className="text-sm font-bold text-gray-800">Thickness by raw material</h3>{availableMaterials.filter(material=>selectedItems.includes(material.id)&&usesDensityLayer(material)).map(material=><label key={material.id} className="block rounded-lg border border-orange-200 bg-white p-3 text-sm font-medium text-gray-800">{material.name}<span className="block text-xs text-gray-500">Layer thickness (mm)</span><input aria-label={`${material.name} layer thickness (mm)`} type="number" min="0.01" max="1000" step="any" value={materialLayers[material.id]??layerMm} onChange={event=>{setMaterialLayers(current=>({...current,[material.id]:event.target.value}));resetMaterialQuantity(material.id);}} className="mt-1 block w-full rounded border p-2"/></label>)}<p className="text-xs text-gray-600">Each thickness applies only to that material. KG materials without density still need manual quantity review.</p></section>}

                {/* Search */}
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search materials..."
                    className="w-full pl-10 pr-4 py-2.5 border-2 border-gray-300 rounded-xl focus:border-orange-500 transition-all text-sm"
                    value={materialSearch}
                    onChange={e => setMaterialSearch(e.target.value)}
                  />
                </div>

                {/* Material List */}
                <div className="border-2 border-gray-200 rounded-xl max-h-64 overflow-y-auto bg-gray-50">
                  {isLoadingMaterials ? (
                    <div className="p-8 text-center">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-orange-500 mb-2" />
                      <p className="text-sm text-gray-500">Loading materials…</p>
                    </div>
                  ) : filteredMaterials.length === 0 ? (
                    <div className="p-8 text-center">
                      <Package className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                      <p className="text-sm text-gray-500">No materials found</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {filteredMaterials.map(m => {
                        const isSelected = selectedItems.includes(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => toggleMaterial(m.id)}
                            className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors ${isSelected ? 'bg-orange-50' : 'hover:bg-white'}`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${isSelected ? 'bg-orange-500 border-orange-500' : 'border-gray-300'}`}>
                                {isSelected && <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 12 12" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M2 6l3 3 5-5" /></svg>}
                              </div>
                              <div>
                                <p className={`text-sm font-semibold ${isSelected ? 'text-orange-800' : 'text-gray-800'}`}>{m.name}</p>
                                <p className="text-xs text-gray-400">Available: {m.available} {m.unit}</p><p className="text-xs text-gray-600">Current rate: {formatMoney(m.cost)} / {m.unit}</p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-bold text-gray-700">₹{m.cost.toFixed(2)}</p>
                              <p className="text-xs text-gray-400">/ {m.unit}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Drawer Footer */}
        {!result && (
          <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex justify-end gap-3">
            <button onClick={onClose} className="px-5 py-2.5 border border-gray-300 rounded-xl text-gray-700 font-semibold hover:bg-gray-100 transition-colors">
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSaving || !canSave}
              className={`px-6 py-2.5 bg-orange-500 text-white rounded-xl font-bold hover:bg-orange-600 transition-colors shadow-sm flex items-center gap-2 ${isSaving || !canSave ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronRight className="h-4 w-4" />}
              {isSaving ? 'Calculating…' : 'Create & Calculate'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Main Costing Page ────────────────────────────────────────────────────────

const Costing: React.FC = () => {
  const location = useLocation();
  const { user, isAdmin, hasPermission } = useAuth();
  const { fetchProducts, groupedProducts } = useProducts();
  const productionGroups = groupedProducts.flatMap(group => group.groupId && group.groupKind !== 'MAIN'
    ? [{id: group.groupId, name: group.groupName}] : []);

  const [costMaterials,setCostMaterials]=useState<CostMaterial[]>([]);
  useEffect(()=>{let active=true;apiClient.post('/api/stock/inventory/',{}).then(response=>{const data=response.data;const rows=Array.isArray(data)?data:(data.inventory || data.data?.inventory || []);if(active && Array.isArray(rows))setCostMaterials(rows.map(item=>({id:item.item_id,name:item.name,unit:item.unit})));}).catch(()=>{ /* Saved amounts remain visible if metadata is unavailable. */ });return ()=>{active=false;};},[]);
  const [castings, setCastings] = useState<CastingProductResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [showCreateDrawer, setShowCreateDrawer] = useState(false);
  const [editTarget, setEditTarget] = useState<CastingProductResponse | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [movingProductId, setMovingProductId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fetchCastings = async () => {
    setIsLoading(true);
    try {
      const products = await viewCastings();
      setCastings(products);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch costings');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchCastings(); }, [location.pathname]);
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') void fetchCastings(); };
    window.addEventListener('focus', refresh);
    const timer=window.setInterval(refresh,60000);
    return () => {window.removeEventListener('focus', refresh);window.clearInterval(timer);};
  }, []);

  // Auto-dismiss messages
  useEffect(() => {
    if (success || error) {
      const t = setTimeout(() => { setSuccess(null); setError(null); }, 4000);
      return () => clearTimeout(t);
    }
  }, [success, error]);

  const handleMoveToProduction = async (productId: string, groupId: string) => {
    setMovingProductId(productId);
    setError(null);
    try {
      const res = await moveToProduction({ operation: 'MoveToProduction', product_id: productId, group_id: groupId, username: user.username });
      if (res.message?.toLowerCase().includes('success')) {
        setSuccess('Product moved to production successfully');
        void fetchProducts().catch(() => undefined);
        setCastings(prev => prev.filter(c => c.product_id !== productId));
      } else {
        setError('Failed to move product to production');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to move to production');
    } finally {
      setMovingProductId(null);
    }
  };

  const handleMoveToProducts = async (id: string) => {
    setMovingProductId(id);
    setError(null);
    try {
      const saved = await moveCustomToProducts(id);
      setCastings(previous => previous.map(entry => entry.product_id === id ? {
        ...entry,
        catalogue_product_id: saved.product_id,
        catalogue_product_code: saved.product_code,
        catalogue_group_id: saved.group_id,
      } : entry));
      setSuccess(`${saved.product_name} saved to Products with code ${saved.product_code}.`);
      void fetchProducts().catch(() => undefined);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to move this custom size to Products.');
    } finally {
      setMovingProductId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await deleteCastingProduct({
        operation: 'DeleteCastingProduct',
        product_id: deleteTarget.id,
        username: user.username,
      });
      if (res.message?.toLowerCase().includes('deleted') || res.message?.toLowerCase().includes('success')) {
        setSuccess(`"${deleteTarget.name}" deleted successfully`);
        setCastings(prev => prev.filter(c => c.product_id !== deleteTarget.id));
      } else {
        setError(res.message || 'Failed to delete');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to delete costing');
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  };

  const handleEditSuccess = (updatedProduct: CastingProductResponse) => {
    setCastings(prev => prev.map(c => c.product_id === updatedProduct.product_id ? updatedProduct : c));
    setEditTarget(null);
    setSuccess('Quantities updated successfully');
  };

  const handleCreateSuccess = (newProduct: CastingProductResponse) => {
    setCastings(prev => [newProduct, ...prev]);
    setShowCreateDrawer(false);
    setSuccess(`"${newProduct.product_name}" created — quantities calculated by backend`);
  };

  const filteredCastings = castings.filter(c =>
    c.product_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-orange-600 via-amber-600 to-yellow-500 rounded-2xl shadow-xl p-6 md:p-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-white">Product Costing</h1>
            <p className="text-orange-100 text-sm md:text-base mt-1">
              Select materials — the system calculates required quantities automatically
            </p>
          </div>
          <div className="flex flex-wrap gap-2 md:gap-3">
            <button
              onClick={fetchCastings}
              disabled={isLoading}
              className={`flex items-center px-5 py-2.5 bg-white/20 backdrop-blur-sm text-white rounded-xl font-medium shadow-lg hover:bg-white/30 transition-all ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={() => setShowCreateDrawer(true)}
              className="flex items-center px-5 py-2.5 bg-white text-orange-600 rounded-xl font-bold shadow-lg hover:shadow-xl hover:scale-105 transition-all"
            >
              <Plus className="w-4 h-4 mr-2" />
              New Costing
            </button>
          </div>
        </div>
      </div>

      {/* Global messages */}
      {(error || success) && (
        <div className={`flex items-start gap-3 px-4 py-3 rounded-xl border-l-4 ${success ? 'bg-green-50 border-green-500' : 'bg-red-50 border-red-500'}`}>
          {success ? <CheckCircle2 className="h-5 w-5 text-green-500 mt-0.5 shrink-0" /> : <AlertCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />}
          <p className={`text-sm font-medium ${success ? 'text-green-700' : 'text-red-700'}`}>{success || error}</p>
        </div>
      )}

      {/* Search */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search by product name…"
            className="w-full pl-10 pr-10 py-2.5 border-2 border-gray-300 rounded-lg focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {searchQuery && (
          <p className="text-xs text-gray-500 mt-2">{filteredCastings.length} result{filteredCastings.length !== 1 ? 's' : ''} for "{searchQuery}"</p>
        )}
      </div>

      {/* Grid */}
      {isLoading ? (
        <CostingSkeleton />
      ) : filteredCastings.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
          <div className="h-16 w-16 bg-orange-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Package className="h-8 w-8 text-orange-300" />
          </div>
          <h3 className="text-lg font-semibold text-gray-700 mb-1">
            {searchQuery ? 'No results found' : 'No costing drafts yet'}
          </h3>
          <p className="text-sm text-gray-400">
            {searchQuery ? 'Try a different search term' : 'Click "New Costing" to create your first product costing'}
          </p>
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="mt-3 text-orange-600 font-semibold text-sm hover:underline">
              Clear search
            </button>
          )}
        </div>
      ) : (
        <GroupedProductList items={filteredCastings} contentClassName="grid gap-4" renderItem={product => (
          <CostingCard
            materials={costMaterials}
            key={product.product_id}
            product={product}
            groups={productionGroups}
            onMove={handleMoveToProduction}
            onMoveToProducts={isAdmin || hasPermission('production') ? handleMoveToProducts : undefined}
            onEdit={setEditTarget}
            onDelete={(id, name) => setDeleteTarget({ id, name })}
            isMoving={movingProductId === product.product_id}
          />
        )} />
      )}

      {/* Create Drawer */}
      {showCreateDrawer && (
        <CreateDrawer
          username={user.username}
          onClose={() => setShowCreateDrawer(false)}
          onSuccess={handleCreateSuccess}
        />
      )}

      {/* Edit Modal */}
      {editTarget && (
        <EditQtyModal
          product={editTarget}
          onClose={() => setEditTarget(null)}
          onSuccess={handleEditSuccess}
        />
      )}


      {/* Delete Confirmation */}
      <DeleteConfirmationDialog
        isOpen={!!deleteTarget}
        title="Delete Costing"
        message={`Are you sure you want to delete the costing for "${deleteTarget?.name}"? This action cannot be undone.`}
        isDeleting={isDeleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default Costing;
