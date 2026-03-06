import { useState, useEffect } from 'react';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { listNodes, createNode, deleteNode } from '../api/nodes';

export default function Nodes() {
  const [nodes, setNodes] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', address: '', port: 22 });

  const load = () => { listNodes().then((r) => setNodes(r.data)).catch(() => {}); };
  useEffect(() => { load(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await createNode({ ...form, port: Number(form.port) });
    setShowForm(false);
    setForm({ name: '', address: '', port: 22 });
    load();
  };

  const handleDelete = async (id, name) => {
    if (!confirm(`Remove node "${name}"?`)) return;
    await deleteNode(id);
    load();
  };

  return (
    <>
      <div className="page-header d-print-none">
        <div className="row align-items-center">
          <div className="col-auto"><h2 className="page-title">Cluster Nodes</h2></div>
          <div className="col-auto ms-auto">
            <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
              <IconPlus size={16} className="me-1" /> Add Node
            </button>
          </div>
        </div>
      </div>
      {showForm && (
        <div className="card mt-3">
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="row g-2">
                <div className="col-md-4">
                  <input placeholder="Name" className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="col-md-4">
                  <input placeholder="Address" className="form-control" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required />
                </div>
                <div className="col-md-2">
                  <input placeholder="Port" type="number" className="form-control" value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} />
                </div>
                <div className="col-auto">
                  <button type="submit" className="btn btn-primary">Add</button>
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
              <tr><th>Name</th><th>Address</th><th>Port</th><th>Status</th><th>Last Seen</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {nodes.length === 0 ? (
                <tr><td colSpan="6" className="text-center text-secondary">No nodes configured</td></tr>
              ) : nodes.map((n) => (
                <tr key={n.id}>
                  <td>{n.name}</td><td>{n.address}</td><td>{n.port}</td>
                  <td><span className={`badge bg-${n.is_active ? 'success' : 'danger'}-lt`}>{n.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td>{n.last_seen ? new Date(n.last_seen).toLocaleString() : 'Never'}</td>
                  <td><button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(n.id, n.name)}><IconTrash size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
