import { useEffect, useState } from 'react';
import ProductCode from './ProductCode';
import { apiClient, handleApiError } from '../utils/api';

type Period = 'daily' | 'weekly' | 'monthly';

interface DispatchUnit {
  unit_id: string;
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

export default function FactoryDispatchReport() {
  const [period, setPeriod] = useState<Period>('daily');
  const [date, setDate] = useState(() => indiaDate.format(new Date()));
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState<DispatchReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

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
    <div className="flex flex-wrap items-end gap-3">
      <label className="text-sm font-medium">Period
        <select value={period} onChange={event => setPeriod(event.target.value as Period)}
          className="mt-1 block rounded-lg border px-3 py-2 dark:bg-gray-700">
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
        </select>
      </label>
      <label className="text-sm font-medium">Report date
        <input type="date" value={date} onChange={event => setDate(event.target.value)}
          className="mt-1 block rounded-lg border px-3 py-2 dark:bg-gray-700" />
      </label>
      <button type="button" onClick={() => setRevision(value => value + 1)} disabled={!date || loading}
        className="rounded-lg border px-3 py-2 disabled:opacity-50">Refresh history</button>
    </div>
    {loading && <p role="status">Loading dispatches…</p>}
    {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
    {report && <>
      <p className="font-medium">{report.start_date}{report.start_date !== report.end_date && ' to ' + report.end_date} · {report.total_units} units dispatched</p>
      {report.products.length === 0 ? <p>No QR dispatches in this period.</p> :
        <div className="space-y-2">
          {report.products.map(product => <details key={JSON.stringify([product.product_id, product.product_name])}
            className="rounded-lg border p-3 dark:border-gray-700">
            <summary className="cursor-pointer font-medium">
              {product.product_name}<ProductCode productId={product.product_id} /> · {product.quantity} units
            </summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead><tr><th className="p-2">QR unit ID</th><th className="p-2">Dispatched at</th><th className="p-2">Scanned by</th><th className="p-2">Destination</th></tr></thead>
                <tbody>{product.units.map(unit => <tr key={unit.unit_id} className="border-t dark:border-gray-700">
                  <td className="p-2">{unit.unit_id}</td>
                  <td className="p-2 whitespace-nowrap">{scanTime.format(new Date(unit.dispatched_at))}</td>
                  <td className="p-2">{unit.dispatched_by || '—'}</td>
                  <td className="p-2">{unit.destination_id || 'Unassigned'}</td>
                </tr>)}</tbody>
              </table>
            </div>
          </details>)}
        </div>}
    </>}
  </section>;
}
