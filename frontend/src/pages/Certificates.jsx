import { useState, useEffect } from 'react';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { listCertificates, createCertificate, deleteCertificate } from '../api/certificates';

export default function Certificates() {
  const [certs, setCerts] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', domain: '', cert_pem: '', key_pem: '', chain_pem: '' });
  const [error, setError] = useState('');

  const load = () => { listCertificates().then((r) => setCerts(r.data)).catch(() => {}); };
  useEffect(() => { load(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await createCertificate(form);
      setShowForm(false);
      setForm({ name: '', domain: '', cert_pem: '', key_pem: '', chain_pem: '' });
      load();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to upload certificate');
    }
  };

  const handleDelete = async (id, name) => {
    if (!confirm(`Delete certificate "${name}"?`)) return;
    await deleteCertificate(id);
    load();
  };

  return (
    <>
      <div className="page-header d-print-none">
        <div className="row align-items-center">
          <div className="col-auto"><h2 className="page-title">SSL Certificates</h2></div>
          <div className="col-auto ms-auto">
            <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
              <IconPlus size={16} className="me-1" /> Upload Certificate
            </button>
          </div>
        </div>
      </div>
      {showForm && (
        <div className="card mt-3">
          <div className="card-body">
            {error && <div className="alert alert-danger">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="row">
                <div className="col-md-6 mb-3">
                  <label className="form-label">Name</label>
                  <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="col-md-6 mb-3">
                  <label className="form-label">Domain</label>
                  <input className="form-control" value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} required />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label">Certificate PEM</label>
                <textarea className="form-control" rows="4" value={form.cert_pem} onChange={(e) => setForm({ ...form, cert_pem: e.target.value })} required />
              </div>
              <div className="mb-3">
                <label className="form-label">Private Key PEM</label>
                <textarea className="form-control" rows="4" value={form.key_pem} onChange={(e) => setForm({ ...form, key_pem: e.target.value })} required />
              </div>
              <div className="mb-3">
                <label className="form-label">Chain PEM (optional)</label>
                <textarea className="form-control" rows="3" value={form.chain_pem} onChange={(e) => setForm({ ...form, chain_pem: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-primary">Upload</button>
            </form>
          </div>
        </div>
      )}
      <div className="card mt-3">
        <div className="table-responsive">
          <table className="table table-vcenter card-table">
            <thead>
              <tr><th>Name</th><th>Domain</th><th>Expires</th><th>Created</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {certs.length === 0 ? (
                <tr><td colSpan="5" className="text-center text-secondary">No certificates uploaded</td></tr>
              ) : certs.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td><td>{c.domain}</td>
                  <td>{new Date(c.expires_at).toLocaleDateString()}</td>
                  <td>{new Date(c.created_at).toLocaleDateString()}</td>
                  <td><button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(c.id, c.name)}><IconTrash size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
