import React, { useState } from 'react';
import { Product, RawMaterial } from '../types';
import { axiosInstance } from '../utils/axiosInstance';

interface PreviewRow {
  id: string;
  name: string;
  code?: string;
  oldQuantity: string;
  existingQuantity: string;
  quantity: string;
  revision: string;
}

interface Props {
  product: Product;
  materials: RawMaterial[];
  loading: boolean;
  onSaved: () => void;
}

const inputClass = 'w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-800';
const primary = 'rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50';

export default function MaterialReplacement({ product, materials, loading, onSaved }: Props) {
  const [oldMaterialId, setOldMaterialId] = useState('');
  const [newMaterialId, setNewMaterialId] = useState('');
  const [scope, setScope] = useState('product');
  const [oldUnits, setOldUnits] = useState('1');
  const [newUnits, setNewUnits] = useState('1');
  const [preview, setPreview] = useState<{ rows: PreviewRow[]; revision: string } | null>(null);
  const [batchProgress, setBatchProgress] = useState<number | null>(null);
  const [conflicted, setConflicted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const recipeIds = product.recipeMaterialIds || Object.keys(product.stockNeeded || {});
  const options = [...materials].sort((a, b) => a.name.localeCompare(b.name));
  const request = { productId: product.id, oldMaterialId, newMaterialId, scope, oldUnits, newUnits };
  const valid = oldMaterialId && newMaterialId && oldMaterialId !== newMaterialId
    && Number.isFinite(Number(oldUnits)) && Number(oldUnits) > 0
    && Number.isFinite(Number(newUnits)) && Number(newUnits) > 0;

  const batchRows = preview && [
    ...preview.rows.filter(row => row.id !== product.id),
    ...preview.rows.filter(row => row.id === product.id),
  ];

  async function submit(save = false) {
    if (busy || !valid || (save && !preview)) return;
    setError('');
    setConflicted(false);
    setBusy(true);
    const batching = Boolean(save && preview && preview.rows.length > 100);
    try {
      if (!save) {
        setPreview(null);
        setBatchProgress(null);
        const response = await axiosInstance.post('/api/production/replace-material/', request);
        setPreview(response.data);
      } else if (batching && batchRows) {
        const start = batchProgress ?? 0;
        setBatchProgress(start);
        for (let offset = start; offset < batchRows.length; offset += 50) {
          const batch = batchRows.slice(offset, offset + 50);
          const quantities = Object.fromEntries(batch.map(row => [row.id, row.quantity]));
          const rowRevisions = Object.fromEntries(batch.map(row => [row.id, row.revision]));
          await axiosInstance.post('/api/production/replace-material/', { ...request, quantities, rowRevisions });
          setBatchProgress(offset + batch.length);
        }
        onSaved();
      } else if (preview) {
        const quantities = Object.fromEntries(preview.rows.map(row => [row.id, row.quantity]));
        await axiosInstance.post('/api/production/replace-material/', { ...request, revision: preview.revision, quantities });
        onSaved();
      }
    } catch (cause: unknown) {
      const response = (cause as { response?: { status?: number; data?: { error?: string } } }).response;
      if (response?.status === 409) {
        if (batching) setConflicted(true);
        else setPreview(null);
      }
      setError(response?.data?.error || (batching ? 'Unable to confirm the last batch. Retry to continue.' : 'Unable to replace the material. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  const confirmedRows = new Set(batchProgress === null ? [] : batchRows?.slice(0, batchProgress).map(row => row.id));

  return (
    <div className="space-y-4 text-gray-900 dark:text-gray-100">
      <fieldset disabled={busy || loading || batchProgress !== null} onChange={() => { setPreview(null); setError(''); }} className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Material to replace
          <select className={inputClass} value={oldMaterialId} onChange={event => setOldMaterialId(event.target.value)}>
            <option value="">Select a material</option>
            {recipeIds.map(id => <option key={id} value={id}>{options.find(item => item.id === id)?.name || id}</option>)}
          </select>
        </label>
        <label className="text-sm">Replacement material
          <select className={inputClass} value={newMaterialId} onChange={event => setNewMaterialId(event.target.value)}>
            <option value="">Select a material</option>
            {options.filter(item => item.id !== oldMaterialId).map(item => (
              <option key={item.id} value={item.id}>{item.name}{item.unit ? ` (${item.unit})` : ''}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">Old material units
          <input className={inputClass} type="number" step="any" value={oldUnits} onChange={event => setOldUnits(event.target.value)} />
        </label>
        <label className="text-sm">Equivalent replacement units
          <input className={inputClass} type="number" step="any" value={newUnits} onChange={event => setNewUnits(event.target.value)} />
        </label>
        <label className="text-sm sm:col-span-2">Apply to
          <select className={inputClass} value={scope} onChange={event => setScope(event.target.value)}>
            <option value="product">This product only</option>
            <option value="group" disabled={!product.groupId}>Matching products in {product.groupName || 'this group'}</option>
          </select>
        </label>
      </fieldset>
      <p className="text-sm text-gray-600 dark:text-gray-300">Enter equivalent amounts. For example, 1 long spool can be replaced by 2 short spools.</p>
      <button type="button" className={primary} disabled={!valid || busy || loading || (batchProgress !== null && !conflicted)} onClick={() => submit()}>{conflicted ? 'Preview remaining products' : 'Preview replacement'}</button>
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      {preview && (
        <div className="space-y-3">
          <p className="text-sm font-medium">{preview.rows.length} product recipes to update</p>
          {batchProgress !== null && <p role="status" className="text-sm">{batchProgress} of {preview.rows.length} products confirmed saved.</p>}
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {preview.rows.map(row => (
              <div key={row.id} className="grid gap-2 py-3 sm:grid-cols-2">
                <div>
                  <strong className="text-sm">{row.name}{row.code ? ` (${row.code})` : ''}</strong>
                  {confirmedRows.has(row.id) && <span className="ml-2 text-sm text-green-700 dark:text-green-300">Saved</span>}
                  <p className="text-sm text-gray-600 dark:text-gray-300">Old quantity {row.oldQuantity}{Number(row.existingQuantity) > 0 ? ` · Already uses ${row.existingQuantity} of the replacement` : ''}</p>
                </div>
                <label className="text-sm">Replacement quantity to add
                  <input
                    className={inputClass} type="number" step="any" value={row.quantity} disabled={busy || batchProgress !== null}
                    onChange={event => {
                      const quantity = event.target.value;
                      setPreview(current => current && ({ ...current, rows: current.rows.map(item => item.id === row.id ? { ...item, quantity } : item) }));
                    }}
                  />
                </label>
              </div>
            ))}
          </div>
          <button type="button" className={primary} disabled={busy || conflicted || preview.rows.some(row => !Number.isFinite(Number(row.quantity)) || Number(row.quantity) <= 0)} onClick={() => submit(true)}>
            {batchProgress === null ? 'Save replacement' : 'Retry remaining batches'}
          </button>
        </div>
      )}
    </div>
  );
}
