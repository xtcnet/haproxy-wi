import { useState, useEffect } from 'react';
import { IconRefresh, IconReload } from '@tabler/icons-react';
import { getConfig, reloadHaproxy } from '../api/haproxy';

export default function Config() {
  const [config, setConfig] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getConfig().then((r) => setConfig(r.data.config || '')).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleReload = async () => {
    await reloadHaproxy();
    load();
  };

  return (
    <>
      <div className="page-header d-print-none">
        <div className="row align-items-center">
          <div className="col-auto"><h2 className="page-title">HAProxy Configuration</h2></div>
          <div className="col-auto ms-auto d-flex gap-2">
            <button className="btn btn-outline-primary" onClick={load}>
              <IconRefresh size={16} className="me-1" /> Refresh
            </button>
            <button className="btn btn-primary" onClick={handleReload}>
              <IconReload size={16} className="me-1" /> Reload HAProxy
            </button>
          </div>
        </div>
      </div>
      <div className="card mt-3">
        <div className="card-body">
          <pre className="bg-dark text-white p-3 rounded" style={{ maxHeight: '70vh', overflow: 'auto', fontSize: '0.85rem' }}>
            {loading ? 'Loading...' : config || 'No configuration generated yet'}
          </pre>
        </div>
      </div>
    </>
  );
}
