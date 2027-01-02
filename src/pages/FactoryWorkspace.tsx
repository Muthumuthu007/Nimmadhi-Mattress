import React, { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { axiosInstance } from '../utils/axiosInstance';

const salesOrigin = import.meta.env.VITE_FACTORY_SALES_ORIGIN || 'https://main.dz1m2wq4vhj8w.amplifyapp.com';

export default function FactoryWorkspace() {
  const { user, isAdmin, hasPermission } = useAuth();
  const { theme } = useTheme();
  const allowed = isAdmin || ['factory_delivery', 'factory_payments', 'factory_dispatch'].some(hasPermission);
  const frame = useRef<HTMLIFrameElement>(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!allowed) return;
    const sendTheme = () => frame.current?.contentWindow?.postMessage({
      type: 'nimmadhi-inventory-theme', theme,
    }, salesOrigin);
    const onReady = (event: MessageEvent) => {
      if (event.origin === salesOrigin && event.source === frame.current?.contentWindow
        && event.data?.type === 'nimmadhi-factory-ready') sendTheme();
    };
    window.addEventListener('message', onReady);
    sendTheme();
    return () => window.removeEventListener('message', onReady);
  }, [allowed, theme]);

  useEffect(() => {
    if (!allowed) return;
    let disposed = false;
    let loading = false;
    let refresh: ReturnType<typeof setTimeout>;
    const send = async () => {
      if (disposed || loading) return;
      loading = true;
      try {
        const { data } = await axiosInstance.post('/api/production/factory-workspace/session/');
        if (disposed) return;
        frame.current?.contentWindow?.postMessage({
          type: 'nimmadhi-factory-session', token: data.token, scopes: data.scopes, username: user.username,
        }, salesOrigin);
        setError('');
        window.clearTimeout(refresh);
        refresh = window.setTimeout(send, 60_000);
      } catch (cause: unknown) {
        if (disposed) return;
        const response = (cause as { response?: { data?: { error?: string } } }).response;
        setError(response?.data?.error || 'Unable to connect to Factory Operations.');
        frame.current?.contentWindow?.postMessage({ type: 'nimmadhi-factory-error' }, salesOrigin);
      } finally {
        loading = false;
      }
    };
    const ready = (event: MessageEvent) => {
      if (event.origin === salesOrigin && event.source === frame.current?.contentWindow
        && event.data?.type === 'nimmadhi-factory-ready') void send();
    };
    window.addEventListener('message', ready);
    void send();
    return () => {
      disposed = true;
      window.clearTimeout(refresh);
      window.removeEventListener('message', ready);
    };
  }, [allowed, retry, user.username]);

  if (!allowed) return <Navigate to="/unauthorized" replace />;
  return (
    <section className="space-y-3">
      <h1 className="text-xl font-semibold">Factory Operations</h1>
      {error && <div role="alert" className="rounded border border-red-400 p-3">
        {error} <button type="button" className="underline" onClick={() => setRetry(value => value + 1)}>Retry connection</button>
      </div>}
      <iframe ref={frame} src={`${salesOrigin}/inventory-factory`} title="Factory Operations"
        allow="camera 'src'" referrerPolicy="no-referrer"
        className="w-full rounded-lg border border-gray-300 dark:border-gray-700"
        style={{ height: 'calc(100dvh - 9rem)', minHeight: '28rem' }} />
    </section>
  );
}
