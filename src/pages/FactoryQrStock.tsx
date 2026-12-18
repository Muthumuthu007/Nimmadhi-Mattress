import { useAuth } from '../contexts/AuthContext';
import FactoryDispatchReport from '../components/FactoryDispatchReport';
import ProductCode from '../components/ProductCode';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, RefreshCw } from 'lucide-react';
import { apiClient, handleApiError } from '../utils/api';
import { newIdempotencyKey } from '../utils/unitApi';

interface FactoryProduct {
  product_id: string;
  product_name: string;
  custom_size: string;
  available: number;
  reserved: number;
}

interface Stock {
  products: FactoryProduct[];
  available: number;
  reserved: number;
}

function readUnitId(raw: string) {
  const value = raw.trim();
  if (!value.startsWith('{')) return value;
  try {
    const payload = JSON.parse(value);
    return typeof payload?.unit_id === 'string' ? payload.unit_id.trim() : '';
  } catch {
    return '';
  }
}

export default function FactoryQrStock() {
  const { hasPermission } = useAuth();
  const canViewReport = hasPermission('production');
  const [showReport, setShowReport] = useState(false);
  const [stock, setStock] = useState<Stock | null>(null);
  const [stockError, setStockError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [input, setInput] = useState('');
  const [filter, setFilter] = useState('');
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lastDispatch, setLastDispatch] = useState('');
  const activeScan = useRef(false);
  const lastCameraScan = useRef('');
  const pendingKeys = useRef(new Map<string, string>());
  const loadSequence = useRef(0);
  const scanInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const sequence = ++loadSequence.current;
    setRefreshing(true);
    setStockError('');
    try {
      const { data } = await apiClient.get<Stock>('/api/production/factory-stock/');
      if (sequence === loadSequence.current) setStock(data);
    } catch (err) {
      if (sequence === loadSequence.current) setStockError(handleApiError(err));
    } finally {
      if (sequence === loadSequence.current) setRefreshing(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const dispatch = useCallback(async (raw: string, fromCamera = false) => {
    if (activeScan.current) return;
    const unitId = readUnitId(raw);
    if (!unitId || unitId.length > 256) {
      setError('Scan a factory QR label or enter its unit ID.');
      return;
    }
    if (fromCamera && lastCameraScan.current === unitId) return;
    lastCameraScan.current = unitId;
    activeScan.current = true;
    setBusy(true);
    setError('');
    const key = pendingKeys.current.get(unitId) || newIdempotencyKey('factory-dispatch');
    pendingKeys.current.set(unitId, key);
    try {
      const { data } = await apiClient.post<{ product_name: string; unit_id: string }>(
        '/api/production/factory-stock/dispatch/', { unit_id: unitId }, { headers: { 'Idempotency-Key': key } },
      );
      pendingKeys.current.delete(unitId);
      setLastDispatch(`${data.product_name || data.unit_id} · ${data.unit_id} dispatched`);
      setInput('');
      await refresh();
    } catch (err) {
      setError(handleApiError(err));
      setInput(unitId);
      if (fromCamera) setCamera(false);
    } finally {
      activeScan.current = false;
      setBusy(false);
    }
  }, [refresh]);

  useEffect(() => {
    if (!camera) return;
    let cancelled = false;
    const scanner = new Html5Qrcode('factory-stock-scanner', {
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      verbose: false,
    });
    const stop = async () => {
      try {
        if (scanner.isScanning) await scanner.stop();
        scanner.clear();
      } catch {
        // The reader may already have been stopped during cleanup.
      }
    };
    scanner.start({ facingMode: 'environment' }, { fps: 8, qrbox: (width, height) => {
      const size = Math.floor(Math.min(width, height, 280) * 0.85);
      return { width: size, height: size };
    } }, value => { if (!cancelled) void dispatch(value, true); }, () => {}).then(() => {
      if (cancelled) void stop();
    }).catch(() => {
      if (!cancelled) {
        setError('Camera unavailable. Check camera permission or use the unit ID field.');
        setCamera(false);
      }
    });
    return () => {
      cancelled = true;
      if (scanner.isScanning) void stop();
    };
  }, [camera, dispatch]);

  useEffect(() => {
    if (!camera && !busy) scanInput.current?.focus();
  }, [camera, busy]);

  function submit(event: FormEvent) {
    event.preventDefault();
    void dispatch(input);
  }

  const rows = stock?.products.filter(row =>
    `${row.product_name} ${row.custom_size}`.toLowerCase().includes(filter.trim().toLowerCase()),
  ) ?? [];

  return <main className="space-y-6 text-gray-900 dark:text-gray-100">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">Factory Stock</h1>
      <div className="flex flex-wrap gap-2">
        {canViewReport && <button type="button" onClick={() => setShowReport(value => !value)} aria-expanded={showReport}
          className="rounded-lg border px-3 py-2">{showReport ? 'Hide movement history' : 'Factory QR Movement History'}</button>}
        <button type="button" onClick={() => void refresh()} disabled={refreshing || busy}
          className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 disabled:opacity-50">
          <RefreshCw size={16} />{refreshing ? 'Refreshing…' : 'Refresh stock'}
        </button>
      </div>
    </header>

    {canViewReport && showReport && <FactoryDispatchReport />}

    <section className="space-y-3 rounded-xl border bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
      <h2 className="text-lg font-semibold">Scan factory dispatch</h2>
      <p className="text-sm text-gray-600 dark:text-gray-300">Scan each label as the unit leaves the factory. Units reserved for a Sales load must be dispatched through that load.</p>
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-[minmax(12rem,1fr)_auto] md:items-end">
        <label className="block min-w-0">
          <span className="text-sm font-medium">QR scan or unit ID</span>
          <input ref={scanInput} value={input} onChange={event => setInput(event.target.value)} disabled={busy}
            className="mt-1 block w-full rounded-lg border px-3 py-2 dark:bg-gray-700" autoComplete="off" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy || !input.trim()}
            className="flex-1 whitespace-nowrap rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
            {busy ? 'Dispatching…' : 'Dispatch unit'}
          </button>
          <button type="button" onClick={() => { setError(''); lastCameraScan.current = ''; setCamera(!camera); }}
            className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2">
            <Camera size={16} />{camera ? 'Stop camera' : 'Scan with camera'}
          </button>
        </div>
      </form>
      {camera && <div id="factory-stock-scanner" className="max-w-md overflow-hidden rounded-lg" />}
      {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
      {lastDispatch && <p role="status" className="break-all text-green-700 dark:text-green-300">{lastDispatch}</p>}
    </section>

    <section className="space-y-4 rounded-xl border bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-5">
          <div><span className="block text-sm">At factory</span><strong className="text-xl">{stock ? stock.available + stock.reserved : '—'}</strong></div>
          <div><span className="block text-sm">Available to dispatch</span><strong className="text-xl">{stock?.available ?? '—'}</strong></div>
          <div><span className="block text-sm">Reserved for Sales</span><strong className="text-xl">{stock?.reserved ?? '—'}</strong></div>
        </div>
        <label><span className="text-sm">Search products</span><input value={filter} onChange={event => setFilter(event.target.value)}
          className="block rounded-lg border px-3 py-2 dark:bg-gray-700" /></label>
      </div>
      {stockError && <p role="alert" className="text-red-700 dark:text-red-300">{stockError} {stock && 'Showing the last loaded balance.'}</p>}
      {!stock && refreshing && <p role="status">Loading factory stock…</p>}
      {stock && <div className="overflow-x-auto"><table className="w-full text-left text-sm">
        <thead className="border-b"><tr><th className="p-2">Product</th><th className="p-2 text-right">Available</th><th className="p-2 text-right">Reserved</th><th className="p-2 text-right">At factory</th></tr></thead>
        <tbody>{rows.map(row => <tr key={`${row.product_id}:${row.custom_size}`} className="border-b dark:border-gray-700">
          <td className="p-2">{row.product_name}<ProductCode productId={row.product_id} />{row.custom_size && <small className="block text-gray-500 dark:text-gray-300">Custom size {row.custom_size}</small>}</td>
          <td className="p-2 text-right">{row.available}</td><td className="p-2 text-right">{row.reserved}</td><td className="p-2 text-right">{row.available + row.reserved}</td>
        </tr>)}
        {!rows.length && <tr><td colSpan={4} className="p-4 text-center">{filter ? 'No matching products.' : 'No QR units are currently at the factory.'}</td></tr>}</tbody>
      </table></div>}
    </section>
  </main>;
}
