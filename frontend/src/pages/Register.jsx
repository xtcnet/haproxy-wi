import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { startRegistration } from '@simplewebauthn/browser';
import { registerBegin, registerComplete, passwordRegister, getMe } from '../api/auth';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [webauthnSupported, setWebauthnSupported] = useState(false);
  const [usePassword, setUsePassword] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  useEffect(() => {
    const supported =
      window.isSecureContext &&
      typeof window.PublicKeyCredential !== 'undefined';
    setWebauthnSupported(supported);
    if (!supported) setUsePassword(true);
  }, []);

  const handlePasskeyRegister = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data: options } = await registerBegin(username, displayName);
      const credential = await startRegistration(options);
      const { data } = await registerComplete(username, credential);
      login(data.access_token, null);
      const { data: user } = await getMe();
      login(data.access_token, user);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordRegister = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      const { data } = await passwordRegister(username, displayName, password);
      login(data.access_token, null);
      const { data: user } = await getMe();
      login(data.access_token, user);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page page-center">
      <div className="container container-tight py-4">
        <div className="card card-md">
          <div className="card-body">
            <h2 className="h2 text-center mb-4">HAProxy-WI</h2>
            <p className="text-secondary text-center mb-4">
              {usePassword ? 'Create your account with a password' : 'Create your account with a passkey'}
            </p>
            {error && <div className="alert alert-danger">{error}</div>}
            {!webauthnSupported && (
              <div className="alert alert-warning">
                Passkey registration requires HTTPS or localhost.
                Using password registration instead.
              </div>
            )}

            {usePassword ? (
              <form onSubmit={handlePasswordRegister}>
                <div className="mb-3">
                  <label className="form-label">Username</label>
                  <input
                    type="text"
                    className="form-control"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label">Display Name</label>
                  <input
                    type="text"
                    className="form-control"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label">Password</label>
                  <input
                    type="password"
                    className="form-control"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label">Confirm Password</label>
                  <input
                    type="password"
                    className="form-control"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="form-footer">
                  <button type="submit" className="btn btn-primary w-100" disabled={loading}>
                    {loading ? 'Setting up...' : 'Register'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handlePasskeyRegister}>
                <div className="mb-3">
                  <label className="form-label">Username</label>
                  <input
                    type="text"
                    className="form-control"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label">Display Name</label>
                  <input
                    type="text"
                    className="form-control"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-footer">
                  <button type="submit" className="btn btn-primary w-100" disabled={loading}>
                    {loading ? 'Setting up...' : 'Register with Passkey'}
                  </button>
                </div>
              </form>
            )}

            {webauthnSupported && (
              <div className="text-center mt-3">
                <a href="#" onClick={(e) => { e.preventDefault(); setUsePassword(!usePassword); setError(''); }}>
                  {usePassword ? 'Use passkey instead' : 'Use password instead'}
                </a>
              </div>
            )}
          </div>
        </div>
        <div className="text-center text-secondary mt-3">
          Already have an account? <Link to="/login">Sign in</Link>
        </div>
      </div>
    </div>
  );
}
