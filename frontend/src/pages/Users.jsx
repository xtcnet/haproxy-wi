import { useState, useEffect } from 'react';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { listUsers, createUser, deleteUser } from '../api/users';
import { useAuth } from '../context/AuthContext';

export default function Users() {
  const [users, setUsers] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ username: '', display_name: '', is_admin: false });
  const [error, setError] = useState('');
  const { user: currentUser } = useAuth();

  const load = () => { listUsers().then((r) => setUsers(r.data)).catch(() => {}); };
  useEffect(() => { load(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await createUser(form);
      setShowForm(false);
      setForm({ username: '', display_name: '', is_admin: false });
      load();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create user');
    }
  };

  const handleDelete = async (id, name) => {
    if (!confirm(`Delete user "${name}"?`)) return;
    try {
      await deleteUser(id);
      load();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to delete user');
    }
  };

  return (
    <>
      <div className="page-header d-print-none">
        <div className="row align-items-center">
          <div className="col-auto"><h2 className="page-title">Users</h2></div>
          <div className="col-auto ms-auto">
            <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
              <IconPlus size={16} className="me-1" /> Add User
            </button>
          </div>
        </div>
      </div>
      {showForm && (
        <div className="card mt-3">
          <div className="card-body">
            {error && <div className="alert alert-danger">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="row g-2">
                <div className="col-md-3">
                  <input placeholder="Username" className="form-control" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
                </div>
                <div className="col-md-3">
                  <input placeholder="Display Name" className="form-control" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} required />
                </div>
                <div className="col-md-2">
                  <label className="form-check mt-2">
                    <input type="checkbox" className="form-check-input" checked={form.is_admin} onChange={(e) => setForm({ ...form, is_admin: e.target.checked })} />
                    <span className="form-check-label">Admin</span>
                  </label>
                </div>
                <div className="col-auto">
                  <button type="submit" className="btn btn-primary">Create</button>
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
              <tr><th>Username</th><th>Display Name</th><th>Role</th><th>Passkey</th><th>Created</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {users.length === 0 ? (
                <tr><td colSpan="6" className="text-center text-secondary">No users</td></tr>
              ) : users.map((u) => (
                <tr key={u.id}>
                  <td>{u.username}</td><td>{u.display_name}</td>
                  <td><span className={`badge bg-${u.is_admin ? 'red' : 'blue'}-lt`}>{u.is_admin ? 'Admin' : 'User'}</span></td>
                  <td><span className={`badge bg-${u.has_credential ? 'success' : 'warning'}-lt`}>{u.has_credential ? 'Registered' : 'Pending'}</span></td>
                  <td>{new Date(u.created_at).toLocaleDateString()}</td>
                  <td>
                    {u.id !== currentUser?.id && (
                      <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(u.id, u.username)}><IconTrash size={14} /></button>
                    )}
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
