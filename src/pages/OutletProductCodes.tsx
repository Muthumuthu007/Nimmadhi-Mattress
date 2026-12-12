import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { apiClient } from '../utils/api';
import './OutletProductCodes.css';

interface Outlet {
  id: string;
  name: string;
}

interface CodeSheet {
  outlet: Outlet;
  assignedGroupCount: number;
  sections: { id: string; name: string; products: { id: string; name: string; code: string | null }[] }[];
}

const endpoint = '/api/production/outlet-product-codes/';

export default function OutletProductCodes() {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [loadingOutlets, setLoadingOutlets] = useState(true);
  const [outletId, setOutletId] = useState('');
  const [sheet, setSheet] = useState<CodeSheet | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const activeSheet = sheet?.outlet.id === outletId ? sheet : null;

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setLoadingOutlets(true);
    apiClient.get<{ outlets: Outlet[] }>(endpoint, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setOutlets(data.outlets); })
      .catch(() => { if (!controller.signal.aborted) setError('Unable to load outlets. Please retry.'); })
      .finally(() => { if (!controller.signal.aborted) setLoadingOutlets(false); });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    if (!outletId) return;
    const controller = new AbortController();
    apiClient.get<CodeSheet>(endpoint, { params: { outlet: outletId }, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setSheet(data); })
      .catch(() => { if (!controller.signal.aborted) setError('Unable to load this outlet’s product codes. Please retry.'); });
    return () => controller.abort();
  }, [outletId, revision]);

  const count = activeSheet?.sections.reduce((total, section) => total + section.products.length, 0) ?? 0;
  const missing = activeSheet?.sections.reduce(
    (total, section) => total + section.products.filter(product => !product.code).length, 0,
  ) ?? 0;

  function retry() {
    setSheet(null);
    setError('');
    setRevision(value => value + 1);
  }

  return (
    <section className="outlet-code-sheet space-y-5">
      <div className="outlet-code-controls space-y-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Outlet Product Codes</h1>
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid min-w-0 flex-1 gap-2 text-sm font-medium dark:text-gray-100 sm:max-w-lg">
            Outlet
            <select
              value={outletId}
              disabled={loadingOutlets || outlets.length === 0}
              onChange={event => {
                setError('');
                setSheet(null);
                setOutletId(event.target.value);
              }}
              className="w-full min-w-0 rounded-lg border bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
            >
              <option value="">{loadingOutlets ? 'Loading outlets…' : 'Choose an outlet'}</option>
              {outlets.map(outlet => (
                <option key={outlet.id} value={outlet.id}>{outlet.id} · {outlet.name}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!count || Boolean(error)}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 font-medium text-white disabled:opacity-50"
          >
            <Printer className="h-4 w-4" aria-hidden="true" /> Print code list
          </button>
        </div>
        {error && (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-700 dark:text-red-300">
            {error}
            <button type="button" onClick={retry} className="font-semibold underline">Retry</button>
          </div>
        )}
        {!error && outletId && !activeSheet && <p role="status">Loading product codes…</p>}
        {!loadingOutlets && !error && outlets.length === 0 && <p>No outlets found.</p>}
      </div>

      {activeSheet && (
        <div className="outlet-code-report overflow-hidden rounded-xl border bg-white dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100">
          <div className="px-4 py-4">
            <h2 className="text-xl font-semibold">{activeSheet.outlet.name} ({activeSheet.outlet.id})</h2>
            {count > 0 && (
              <p className="mt-1 text-sm">{count} products across {activeSheet.sections.length} subgroups</p>
            )}
            {missing > 0 && <p className="mt-1 text-sm">Pending codes are shown as a dash ({missing}).</p>}
            {!count && <p className="mt-1 text-sm">
              {activeSheet.assignedGroupCount
                ? 'There are no eligible catalogue products in the assigned groups.'
                : 'There are no product groups explicitly assigned to this outlet.'}
            </p>}
          </div>
          {count > 0 && (
            <table className="outlet-code-table w-full border-collapse text-left text-sm">
              <thead className="bg-gray-100 dark:bg-gray-700">
                <tr>
                  <th scope="col" className="w-24 px-4 py-2">Code</th>
                  <th scope="col" className="px-4 py-2">Product</th>
                </tr>
              </thead>
              {activeSheet.sections.map(section => (
                <tbody key={section.id}>
                  <tr className="outlet-code-group bg-indigo-50 dark:bg-indigo-900/40">
                    <th scope="rowgroup" colSpan={2} className="px-4 py-2">{section.name}</th>
                  </tr>
                  {section.products.map(product => (
                    <tr key={product.id} className="border-t dark:border-gray-700">
                      <td className="px-4 py-2 font-mono font-semibold">{product.code ?? '—'}</td>
                      <td className="break-words px-4 py-2">{product.name}</td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          )}
        </div>
      )}
    </section>
  );
}
