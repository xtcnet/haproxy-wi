import { useState, useEffect } from 'react';
import { IconRefresh } from '@tabler/icons-react';
import { getStats } from '../api/dashboard';
import { getHaproxyStats, reloadHaproxy } from '../api/haproxy';

function StatsCard({ title, value, subValue, color }) {
  return (
    <div className="col-sm-6 col-lg-3">
      <div className="card">
        <div className="card-body">
          <div className={`subheader text-${color}`}>{title}</div>
          <div className="d-flex align-items-baseline mt-1">
            <div className="h1 mb-0 me-2">{value}</div>
            {subValue && <div className="me-auto text-secondary">{subValue}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [haStats, setHaStats] = useState(null);
  const [reloading, setReloading] = useState(false);

  const loadData = () => {
    getStats().then((r) => setStats(r.data)).catch(() => {});
    getHaproxyStats().then((r) => setHaStats(r.data)).catch(() => {});
  };

  useEffect(() => { loadData(); }, []);

  const handleReload = async () => {
    setReloading(true);
    try {
      await reloadHaproxy();
      loadData();
    } finally {
      setReloading(false);
    }
  };

  return (
    <>
      <div className="page-header d-print-none">
        <div className="row align-items-center">
          <div className="col-auto"><h2 className="page-title">Dashboard</h2></div>
          <div className="col-auto ms-auto">
            <button className="btn btn-primary" onClick={handleReload} disabled={reloading}>
              <IconRefresh size={16} className="me-1" />
              {reloading ? 'Reloading...' : 'Reload HAProxy'}
            </button>
          </div>
        </div>
      </div>
      <div className="row row-deck row-cards mt-3">
        <StatsCard title="Proxies" value={stats?.total_proxies ?? '-'} subValue={`${stats?.active_proxies ?? 0} active`} color="primary" />
        <StatsCard title="Servers" value={stats?.total_servers ?? '-'} subValue={`${stats?.active_servers ?? 0} active`} color="success" />
        <StatsCard title="Certificates" value={stats?.total_certificates ?? '-'} subValue={`${stats?.expiring_certificates ?? 0} expiring`} color="warning" />
        <StatsCard title="Nodes" value={stats?.total_nodes ?? '-'} subValue={`${stats?.active_nodes ?? 0} active`} color="info" />
      </div>
      {haStats && (
        <div className="row mt-3">
          <div className="col-12">
            <div className="card">
              <div className="card-header"><h3 className="card-title">HAProxy Live Stats</h3></div>
              <div className="table-responsive">
                <table className="table table-vcenter card-table">
                  <thead>
                    <tr><th>Name</th><th>Type</th><th>Status</th><th>Sessions (cur/max)</th><th>Bytes In/Out</th></tr>
                  </thead>
                  <tbody>
                    {[...(haStats.frontends || []), ...(haStats.backends || []), ...(haStats.servers || [])].map((entry, i) => (
                      <tr key={i}>
                        <td>{entry.pxname}</td>
                        <td>
                          <span className={`badge bg-${entry.svname === 'FRONTEND' ? 'blue' : entry.svname === 'BACKEND' ? 'purple' : 'green'}-lt`}>
                            {entry.svname}
                          </span>
                        </td>
                        <td>
                          <span className={`badge bg-${entry.status === 'UP' || entry.status === 'OPEN' ? 'success' : 'danger'}-lt`}>
                            {entry.status}
                          </span>
                        </td>
                        <td>{entry.scur || 0}/{entry.smax || 0}</td>
                        <td>{entry.bin || 0}/{entry.bout || 0}</td>
                      </tr>
                    ))}
                    {!haStats.frontends?.length && !haStats.backends?.length && (
                      <tr><td colSpan="5" className="text-center text-secondary">No HAProxy stats available</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
