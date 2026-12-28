import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import ProductCode from './ProductCode';
import { apiClient, handleApiError } from '../utils/api';

type Period = 'daily' | 'weekly' | 'monthly';

interface DispatchUnit {
  unit_id: string;
  movement_id: string | null;
  can_undo?: boolean;
  status?: 'DISPATCHED' | 'UNDONE' | 'RECEIVED';
  dispatched_at: string;
  dispatched_by: string | null;
  destination_id: string | null;
}

interface DispatchReport {
  start_date: string;
  end_date: string;
  total_units: number;
  products: { product_id: string; product_name: string; quantity: number; units: DispatchUnit[] }[];
}

const indiaDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });
const scanTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short',
});

export default function FactoryDispatchReport({ onUndo }: { onUndo?: () => void }) {
  const [period, setPeriod] = useState<Period>('daily');
  const [date, setDate] = useState(() => indiaDate.format(new Date()));
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState<DispatchReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [undoing, setUndoing] = useState(false);
  const [undoMessage, setUndoMessage] = useState('');

  async function undoDispatch(unit: DispatchUnit) {
    if (undoing || !unit.can_undo || !unit.movement_id) return;
    if (!window.confirm('Confirm this unit is physically at the factory. Return it to Factory Stock?')) return;
    setUndoing(true);
    setError('');
    setUndoMessage('');
    try {
      const { data } = await apiClient.post<{ message: string }>('/api/production/factory-stock/undo-dispatch/', {
        unit_id: unit.unit_id,
        movement_id: unit.movement_id,
      });
      setUndoMessage(data.message);
      setRevision(value => value + 1);
      onUndo?.();
    } catch (reason) {
      setError(handleApiError(reason));
    } finally {
      setUndoing(false);
    }
  }


  useEffect(() => {
    if (!date) {
      setReport(null);
      setLoading(false);
      setError('');
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setReport(null);
    setError('');
    void apiClient.get<DispatchReport>('/api/production/factory-stock/dispatch-report/', {
      params: { period, date },
      signal: controller.signal,
    }).then(({ data }) => {
      if (!controller.signal.aborted) setReport(data);
    }).catch(reason => {
      if (!controller.signal.aborted) setError(handleApiError(reason));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [period, date, revision]);

  return <section className="space-y-4 rounded-xl border bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
    <h2 className="text-lg font-semibold">Factory QR Movement History</h2>
    <p className="text-sm text-gray-600 dark:text-gray-300">
      Units dispatched by Inventory QR scan. Dates and times are in IST.
    </p>
    <div className="grid gap-3 sm:grid-cols-[minmax(8rem,11rem)_minmax(10rem,13rem)_auto] sm:items-end sm:justify-start">
      <label className="grid min-w-0 gap-1.5 text-sm font-medium">
        <span>Period</span>
        <span className="relative block">
          <select value={period} onChange={event => setPeriod(event.target.value as Period)}
            className="block h-11 w-full appearance-none rounded-lg border border-gray-300 bg-white px-3 pr-9 dark:border-gray-500 dark:bg-gray-700">
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
          <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
        </span>
      </label>
      <label className="grid min-w-0 gap-1.5 text-sm font-medium">
        <span>Report date</span>
        <input type="date" value={date} onChange={event => setDate(event.target.value)}
          className="block h-11 w-full min-w-0 appearance-none rounded-lg border border-gray-300 bg-white px-3 dark:border-gray-500 dark:bg-gray-700 dark:[color-scheme:dark]" />
      </label>
      <button type="button" onClick={() => setRevision(value => value + 1)} disabled={!date || loading}
        className="inline-flex h-11 items-center justify-center rounded-lg border border-gray-300 px-4 text-sm font-medium hover:bg-gray-100 disabled:opacity-50 dark:border-gray-500 dark:hover:bg-gray-700">
        Refresh history
      </button>
    </div>
    {undoMessage && <p role="status">{undoMessage}</p>}
    {loading && <p role="status">Loading dispatches…</p>}
    {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
    {report && <>
      <p className="font-medium">{report.start_date}{report.start_date !== report.end_date && ' to ' + report.end_date} · {report.total_units} units dispatched</p>
      {report.products.length === 0 ? <p>No QR dispatches in this period.</p> :
        <div className="space-y-2">
          {report.products.map(product => <details key={JSON.stringify([product.product_id, product.product_name])}
            className="rounded-lg border p-3 dark:border-gray-700">
            <summary className="cursor-pointer font-medium">
              {product.product_name}<ProductCode productId={product.product_id} /> · {product.quantity} dispatched{product.units.length > product.quantity && ` · ${product.units.length - product.quantity} undone`}
            </summary>
            <div className="mt-2 overflow-x-auto" role="region" tabIndex={0} aria-label="Dispatched QR units">
              <table className="w-full text-left text-sm">
                <thead><tr><th className="p-2">QR unit ID</th><th className="p-2">Dispatched at</th><th className="p-2">Scanned by</th><th className="p-2">Destination</th><th className="p-2">Status</th></tr></thead>
                <tbody>{product.units.map(unit => <tr key={unit.unit_id} className="border-t dark:border-gray-700">
                  <td className="min-w-36 p-2 [overflow-wrap:anywhere]">{unit.unit_id}</td>
                  <td className="p-2 whitespace-nowrap">{scanTime.format(new Date(unit.dispatched_at))}</td>
                  <td className="p-2">{unit.dispatched_by || '—'}</td>
                  <td className="p-2">{unit.destination_id || 'Unassigned'}</td>
                  <td className="p-2 whitespace-nowrap">
                    {unit.can_undo ? <button type="button" disabled={undoing} onClick={() => void undoDispatch(unit)}
                      className="rounded-md border border-gray-300 px-3 py-2 hover:bg-gray-100 disabled:opacity-50 dark:border-gray-500 dark:hover:bg-gray-700">
                      Undo Dispatch
                    </button> : unit.status === 'UNDONE' ? 'Undone' : unit.status === 'RECEIVED' ? 'Received' : 'Dispatched'}
                  </td>
                </tr>)}</tbody>
              </table>
            </div>
          </details>)}
        </div>}
    </>}
  </section>;
}
