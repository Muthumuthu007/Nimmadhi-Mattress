import { useState, type FormEvent } from 'react';
import { axiosInstance } from '../utils/axiosInstance';
import { handleApiError } from '../utils/api';
import type { InventoryGroup } from '../hooks/useInventorySearch';

type Placement = { mode: 'materials' | 'group'; group: InventoryGroup; itemId?: string };

function groupOptions(groups: InventoryGroup[], parents: string[] = [], label = '') {
  const options: { id: string; label: string; parents: string[] }[] = [];
  for (const group of groups) {
    if (!group.group_id || group.group_type === 'production') continue;
    const path = label ? `${label} → ${group.group_name}` : group.group_name;
    options.push({ id: group.group_id, label: path, parents });
    options.push(...groupOptions(group.subgroups, [...parents, group.group_id], path));
  }
  return options;
}

export default function RawMaterialPlacementDialog({ placement, tree, onClose, onSaved }: {
  placement: Placement; tree: InventoryGroup[]; onClose: () => void; onSaved: (message: string) => void;
}) {
  const [destination, setDestination] = useState('');
  const [selected, setSelected] = useState<string[]>(placement.itemId ? [placement.itemId] : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { group, mode, itemId } = placement;
  const isTransfer = mode === 'materials';
  const options = groupOptions(tree);
  const currentParent = options.find(option => option.id === group.group_id)?.parents.at(-1);
  const candidates = options.filter(option => option.id !== group.group_id &&
    (isTransfer || (!option.parents.includes(group.group_id!) && option.id !== currentParent)));
  const materials = itemId ? group.items.filter(item => item.item_id === itemId) : group.items;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || !destination || (isTransfer && (!selected.length || selected.length > 98))) return;
    setBusy(true);
    setError('');
    try {
      if (isTransfer) {
        await axiosInstance.post('/api/stock/groups/transfer-materials/', {
          item_ids: selected, source_group_id: group.group_id, target_group_id: destination,
        });
      } else {
        await axiosInstance.post('/api/stock/groups/place/', {
          group_id: group.group_id, parent_id: destination === '__root__' ? null : destination,
        });
      }
      onSaved(isTransfer ? `Transferred ${selected.length} raw material(s).` : 'Group placement saved.');
    } catch (err) {
      setError(handleApiError(err));
    } finally {
      setBusy(false);
    }
  }

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
    <form onSubmit={save} role="dialog" aria-modal="true" aria-labelledby="raw-material-placement-title"
      className="w-full max-w-lg max-h-[90vh] overflow-auto space-y-4 rounded-xl bg-white p-6 dark:bg-gray-800 dark:text-white">
      <h2 id="raw-material-placement-title" className="text-xl font-semibold">{isTransfer ? 'Transfer raw materials' : 'Place group'} · {group.group_name === 'null' ? 'Ungrouped' : group.group_name}</h2>
      {isTransfer && <fieldset className="max-h-56 space-y-2 overflow-auto rounded border p-3" disabled={busy}>
        <legend>Materials to transfer</legend>
        {materials.map(item => <label className="flex items-center gap-2" key={item.item_id}>
          <input type="checkbox" checked={selected.includes(item.item_id)} disabled={Boolean(itemId)}
            onChange={e => setSelected(previous => e.target.checked ? [...previous, item.item_id] : previous.filter(id => id !== item.item_id))} />
          {item.name}
        </label>)}
      </fieldset>}
      {!isTransfer && <p>Move this group together with its materials and subgroups.</p>}
      <label className="block space-y-1">
        <span>{isTransfer ? 'Destination group or subgroup' : 'New parent group'}</span>
        <select required autoFocus value={destination} disabled={busy} onChange={e => setDestination(e.target.value)}
          className="block w-full rounded border p-2 dark:bg-gray-700">
          <option value="">Choose a destination</option>
          {!isTransfer && currentParent && <option value="__root__">Make top-level group</option>}
          {candidates.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
      </label>
      {selected.length > 98 && <p role="alert">Select up to 98 materials per transfer.</p>}
      {error && <p role="alert" className="text-red-600">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={busy || !destination || (isTransfer && (!selected.length || selected.length > 98))}
          className="rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-50">{busy ? 'Saving…' : isTransfer ? 'Transfer materials' : 'Save placement'}</button>
        <button type="button" disabled={busy} onClick={onClose}>Cancel</button>
      </div>
    </form>
  </div>;
}
