import { useState, useEffect } from 'react';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { listServers, createServer, deleteServer } from '../api/servers';
import { listProxies } from '../api/proxies';

export default function Servers() {
  const [servers, setServers] = useState([]);
  const [proxies, setProxies] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [filterProxy, setFilterProxy] = useState('');
  const [form, setForm] = useState({ name: '', address: '', port: 80, weight: 1, max_connections: 1000, proxy_id: '' });

  const load = () => {
    listServers(filterProxy || undefined).then((r) => setServers(r.data)).catch(() => {});
    listProxies().then((r) => setProxies(r.data)).catch(() => {});
  };

  useEffect(() => { load(); }, [filterProxy]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await createServer({ ...form, port: Number(form.port), weight: Number(form.weight), max_connections: Number(form.max_connections) });
    setShowForm(false);
    setForm({ name: '', address: '', port: 80, weight: 1, max_connections: 1000, proxy_id: '' });
    load();
  };

  const handleDelete = async (id, name) => {
    if (!confirm(`Delete server "${name}"?`)) return;
    await deleteServer(id);
    load();
  };

  const proxyName = (pid) => proxies.find((p) => p.id === pid)?.name || pid;

  return (
    <>
      <div className="page-header d-print-none">
        <div className="row align-items-center">
          <div className="col-auto"><h2 className="page-title">Backend Servers</h2></div>
          <div className="col-auto ms-auto d-flex gap-2">
            <select className="form-select form-select-sm" value={filterProxy} onChange={(e) => setFilterProxy(e.target.value)} style={{width: 200}}>
              <option value="">All proxies</option>
              {proxies.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button className="btn btn-primary btn-sm" onClick={() => setShowForm(!showForm)}>
              <IconPlus size={16} className="me-1" /> Add Server
            </button>
          </div>
        </div>
      </div>
      {showForm && (
        <div className="card mt-3">
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="row g-2">
                <div className="col-md-2">
                  <input placeholder="Name" className="form-control form-control-sm" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="col-md-2">
                  <input placeholder="Address" className="form-control form-control-sm" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required />
                </div>
                <div className="col-md-1">
                  <input placeholder="Port" type="number" className="form-control form-control-sm" value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} required />
                </div>
                <div className="col-md-1">
                  <input placeholder="Weight" type="number" className="form-control form-control-sm" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} />
                </div>
                <div className="col-md-2">
                  <select className="form-select form-select-sm" value={form.proxy_id} onChange={(e) => setForm({ ...form, proxy_id: e.target.value })} required>
                    <option value="">Select proxy...</option>
                    {proxies.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="col-auto">
                  <button type="submit" className="btn btn-sm btn-primary">Add</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      <div className="card mt-3">
        <div className="table-responsive">
          <table className="table table-vcenter card-table">
            <thead>
              <tr><th>Name</th><th>Address</th><th>Port</th><th>Weight</th><th>Max Conn</th><th>Proxy</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {servers.length === 0 ? (
                <tr><td colSpan="8" className="text-center text-secondary">No servers configured</td></tr>
              ) : servers.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td><td>{s.address}</td><td>{s.port}</td><td>{s.weight}</td><td>{s.max_connections}</td>
                  <td>{proxyName(s.proxy_id)}</td>
                  <td><span className={`badge bg-${s.enabled ? 'success' : 'secondary'}-lt`}>{s.enabled ? 'Enabled' : 'Disabled'}</span></td>
                  <td><button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(s.id, s.name)}><IconTrash size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
