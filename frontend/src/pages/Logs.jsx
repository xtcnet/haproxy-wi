import { useState, useEffect } from 'react';
import { IconRefresh } from '@tabler/icons-react';
import { getLogs } from '../api/haproxy';

export default function Logs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getLogs(200).then((r) => setLogs(r.data.logs || [])).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  return (
    <>
      <div className="page-header d-print-none">
        <div className="row align-items-center">
          <div className="col-auto"><h2 className="page-title">HAProxy Logs</h2></div>
          <div className="col-auto ms-auto">
            <button className="btn btn-outline-primary" onClick={load} disabled={loading}>
              <IconRefresh size={16} className="me-1" /> Refresh
            </button>
          </div>
        </div>
      </div>
      <div className="card mt-3">
        <div className="card-body">
          <pre className="bg-dark text-white p-3 rounded" style={{ maxHeight: '70vh', overflow: 'auto', fontSize: '0.8rem' }}>
            {loading ? 'Loading...' : logs.length === 0 ? 'No logs available' : logs.join('\n')}
          </pre>
        </div>
      </div>
    </>
  );
}
