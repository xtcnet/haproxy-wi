import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { createProxy, getProxy, updateProxy } from '../api/proxies';
import { listCertificates } from '../api/certificates';

export default function ProxyForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const [certs, setCerts] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '', mode: 'http', bind_address: '*', bind_port: 80,
    ssl_enabled: false, certificate_id: '', algorithm: 'roundrobin',
    health_check: true, health_check_path: '/', enabled: true,
  });

  useEffect(() => {
    listCertificates().then((r) => setCerts(r.data)).catch(() => {});
    if (isEdit) {
      getProxy(id).then((r) => {
        const d = r.data;
        setForm({
          name: d.name, mode: d.mode, bind_address: d.bind_address,
          bind_port: d.bind_port, ssl_enabled: d.ssl_enabled,
          certificate_id: d.certificate_id || '', algorithm: d.algorithm,
          health_check: d.health_check, health_check_path: d.health_check_path,
          enabled: d.enabled,
        });
      });
    }
  }, [id, isEdit]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = { ...form, bind_port: Number(form.bind_port), certificate_id: form.certificate_id || null };
      if (isEdit) await updateProxy(id, payload);
      else await createProxy(payload);
      navigate('/proxies');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save proxy');
    }
  };

  return (
    <>
      <div className="page-header d-print-none">
        <h2 className="page-title">{isEdit ? 'Edit Proxy' : 'New Proxy'}</h2>
      </div>
      <div className="card mt-3">
        <div className="card-body">
          {error && <div className="alert alert-danger">{error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="row">
              <div className="col-md-6 mb-3">
                <label className="form-label">Name</label>
                <input name="name" className="form-control" value={form.name} onChange={handleChange} required />
              </div>
              <div className="col-md-3 mb-3">
                <label className="form-label">Mode</label>
                <select name="mode" className="form-select" value={form.mode} onChange={handleChange}>
                  <option value="http">HTTP</option>
                  <option value="tcp">TCP</option>
                </select>
              </div>
              <div className="col-md-3 mb-3">
                <label className="form-label">Algorithm</label>
                <select name="algorithm" className="form-select" value={form.algorithm} onChange={handleChange}>
                  <option value="roundrobin">Round Robin</option>
                  <option value="leastconn">Least Connections</option>
                  <option value="source">Source</option>
                </select>
              </div>
            </div>
            <div className="row">
              <div className="col-md-4 mb-3">
                <label className="form-label">Bind Address</label>
                <input name="bind_address" className="form-control" value={form.bind_address} onChange={handleChange} />
              </div>
              <div className="col-md-4 mb-3">
                <label className="form-label">Bind Port</label>
                <input name="bind_port" type="number" className="form-control" value={form.bind_port} onChange={handleChange} required />
              </div>
              <div className="col-md-4 mb-3">
                <label className="form-label">Health Check Path</label>
                <input name="health_check_path" className="form-control" value={form.health_check_path} onChange={handleChange} />
              </div>
            </div>
            <div className="row">
              <div className="col-md-4 mb-3">
                <label className="form-check">
                  <input name="ssl_enabled" type="checkbox" className="form-check-input" checked={form.ssl_enabled} onChange={handleChange} />
                  <span className="form-check-label">SSL Enabled</span>
                </label>
              </div>
              <div className="col-md-4 mb-3">
                <label className="form-check">
                  <input name="health_check" type="checkbox" className="form-check-input" checked={form.health_check} onChange={handleChange} />
                  <span className="form-check-label">Health Check</span>
                </label>
              </div>
              <div className="col-md-4 mb-3">
                <label className="form-check">
                  <input name="enabled" type="checkbox" className="form-check-input" checked={form.enabled} onChange={handleChange} />
                  <span className="form-check-label">Enabled</span>
                </label>
              </div>
            </div>
            {form.ssl_enabled && (
              <div className="mb-3">
                <label className="form-label">SSL Certificate</label>
                <select name="certificate_id" className="form-select" value={form.certificate_id} onChange={handleChange}>
                  <option value="">Select certificate...</option>
                  {certs.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.domain})</option>)}
                </select>
              </div>
            )}
            <div className="d-flex gap-2">
              <button type="submit" className="btn btn-primary">Save</button>
              <button type="button" className="btn btn-outline-secondary" onClick={() => navigate('/proxies')}>Cancel</button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
