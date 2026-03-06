import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { IconPlus, IconEdit, IconTrash } from '@tabler/icons-react';
import { listProxies, deleteProxy } from '../api/proxies';

export default function Proxies() {
  const [proxies, setProxies] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    listProxies().then((r) => setProxies(r.data)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id, name) => {
    if (!confirm(`Delete proxy "${name}"?`)) return;
    await deleteProxy(id);
    load();
  };

  return (
    <>
      <div className="page-header d-print-none">
        <div className="row align-items-center">
          <div className="col-auto"><h2 className="page-title">Proxies</h2></div>
          <div className="col-auto ms-auto">
            <Link to="/proxies/new" className="btn btn-primary">
              <IconPlus size={16} className="me-1" /> New Proxy
            </Link>
          </div>
        </div>
      </div>
      <div className="card mt-3">
        <div className="table-responsive">
          <table className="table table-vcenter card-table">
            <thead>
              <tr><th>Name</th><th>Mode</th><th>Bind</th><th>Algorithm</th><th>Servers</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="text-center"><div className="spinner-border spinner-border-sm" /></td></tr>
              ) : proxies.length === 0 ? (
                <tr><td colSpan="7" className="text-center text-secondary">No proxies configured</td></tr>
              ) : proxies.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td><span className={`badge bg-${p.mode === 'http' ? 'blue' : 'purple'}-lt`}>{p.mode.toUpperCase()}</span></td>
                  <td>{p.bind_address}:{p.bind_port}</td>
                  <td>{p.algorithm}</td>
                  <td>{p.servers?.length || 0}</td>
                  <td><span className={`badge bg-${p.enabled ? 'success' : 'secondary'}-lt`}>{p.enabled ? 'Enabled' : 'Disabled'}</span></td>
                  <td>
                    <Link to={`/proxies/${p.id}/edit`} className="btn btn-sm btn-outline-primary me-1"><IconEdit size={14} /></Link>
                    <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(p.id, p.name)}><IconTrash size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
