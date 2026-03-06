import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { startAuthentication } from '@simplewebauthn/browser';
import { loginBegin, loginComplete, passwordLogin, getMe } from '../api/auth';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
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

  const handlePasskeyLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data: options } = await loginBegin(username);
      const credential = await startAuthentication(options);
      const { data } = await loginComplete(username, credential);
      login(data.access_token, null);
      const { data: user } = await getMe();
      login(data.access_token, user);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await passwordLogin(username, password);
      login(data.access_token, null);
      const { data: user } = await getMe();
      login(data.access_token, user);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Login failed');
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
              {usePassword ? 'Sign in with your password' : 'Sign in with your passkey'}
            </p>
            {error && <div className="alert alert-danger">{error}</div>}
            {!webauthnSupported && (
              <div className="alert alert-warning">
                Passkey authentication requires HTTPS or localhost.
                Using password login instead.
              </div>
            )}

            {usePassword ? (
              <form onSubmit={handlePasswordLogin}>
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
                  <label className="form-label">Password</label>
                  <input
                    type="password"
                    className="form-control"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="form-footer">
                  <button type="submit" className="btn btn-primary w-100" disabled={loading}>
                    {loading ? 'Authenticating...' : 'Sign in'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handlePasskeyLogin}>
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
                <div className="form-footer">
                  <button type="submit" className="btn btn-primary w-100" disabled={loading}>
                    {loading ? 'Authenticating...' : 'Sign in with Passkey'}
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
          Don't have an account? <Link to="/register">Register</Link>
        </div>
      </div>
    </div>
  );
}
