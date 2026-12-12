import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { updateGrn } from '../utils/grnApi';
import type { CreateGrnPayload, GrnRecord } from '../utils/grnApi';

const fields = [
  ['date', 'GRN date', 'date'],
  ['supplierName', 'Supplier name', 'text'],
  ['rawMaterial', 'Raw material', 'text'],
  ['billNumber', 'Bill number', 'text'],
  ['billDate', 'Bill date', 'date'],
  ['billedQuantity', 'Billed quantity', 'number'],
  ['receivedQuantity', 'Received quantity', 'number'],
  ['transport', 'Transport', 'text'],
  ['tallyReference', 'Tally reference', 'text'],
  ['costing', 'Costing', 'number'],
  ['taxPercentage', 'Tax percentage', 'number'],
  ['sgstAmount', 'SGST amount', 'number'],
  ['cgstAmount', 'CGST amount', 'number'],
  ['igstAmount', 'IGST amount', 'number'],
  ['totalAmount', 'Total amount', 'number'],
] as const satisfies readonly (readonly [keyof CreateGrnPayload, string, string])[];

export default function GrnEditDialog({ record, onClose, onSaved }: {
  record: GrnRecord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const payload = Object.fromEntries(fields.map(([key, , type]) => [
      key, type === 'number' ? Number(data.get(key)) : String(data.get(key)),
    ])) as unknown as CreateGrnPayload;
    setSaving(true);
    setError('');
    try {
      await updateGrn(record, payload);
      onSaved();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to save changes.');
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="grn-edit-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl bg-white p-5 text-gray-900 shadow-xl backdrop:bg-black/50 dark:bg-gray-900 dark:text-gray-100"
    >
      <h2 id="grn-edit-title" className="text-xl font-semibold">Edit GRN {record.grnId}</h2>
      <form onSubmit={save} className="mt-4">
        <fieldset disabled={saving} className="grid gap-3 sm:grid-cols-2">
          {fields.map(([key, label, type]) => (
            <label key={key} className="grid gap-1 text-sm font-medium">
              {label}
              <input
                name={key}
                type={type}
                defaultValue={type === 'date' ? String(record[key] ?? '').slice(0, 10) : record[key] ?? ''}
                required={key !== 'transport' && key !== 'tallyReference'}
                step={type === 'number' ? 'any' : undefined}
                min={type === 'number' ? 0 : undefined}
                max={key === 'taxPercentage' ? 100 : undefined}
                maxLength={type === 'text' ? 500 : undefined}
                className="min-w-0 rounded-lg border border-gray-300 bg-transparent px-3 py-2"
              />
            </label>
          ))}
        </fieldset>
        {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg border px-4 py-2">Cancel</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white disabled:opacity-60">
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
