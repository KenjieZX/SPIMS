import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import logo from '../assets/spimsLogo.png';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import FormField from '../components/ui/FormField';
import { homeFor } from '../utils/format';
import './Login.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const signedIn = await login(email, password);
      navigate(homeFor(signedIn.role));
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login">
      <div className="login__panel">
        <div className="login__brand">
          <img src={logo} alt="SPIMS" className="login__logo" />
          <p className="login__subtitle">Smart Poultry Inventory Management System</p>
        </div>

        <h1 className="login__heading">Sign in</h1>
        <p className="login__lede">Access the cold-storage operations console.</p>

        <Alert tone="danger">{error}</Alert>

        <form onSubmit={handleSubmit} noValidate>
          <FormField label="Email address" htmlFor="email">
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              autoComplete="username"
              required
            />
          </FormField>

          <FormField label="Password" htmlFor="password">
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </FormField>

          <Button type="submit" fullWidth disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <button className="login__track-link" onClick={() => navigate('/track')}>
          Track an order instead →
        </button>
      </div>

      <div className="login__aside" aria-hidden="true">
        <div className="login__aside-content">
          <div className="login__aside-eyebrow">Cold-chain visibility</div>
          <h2 className="login__aside-heading">
            Every tray accounted for, from freezer to fulfillment.
          </h2>
          <p className="login__aside-text">
            SPIMS pairs AI-assisted tray counts with real-time stock and order
            tracking — built for teams who can't afford to guess what's in
            cold storage.
          </p>
        </div>
      </div>
    </div>
  );
}
