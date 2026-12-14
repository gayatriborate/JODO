import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminLogin, getAdmin } from '../services/auth';
import BrandLogo from '../components/common/BrandLogo';
import { useLanguage } from '../context/LanguageContext';

export default function AdminLogin() {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await adminLogin(identifier, password);
      const identity = await getAdmin();
      const role = identity.data?.admin?.role;
      const roleRoutes = {
        'super-admin': '/admin/super',
        'national-administrator': '/admin/national',
        'state-administrator': '/admin/state',
        'district-administrator': '/admin/district',
        'community-coordinator': '/admin/community',
        'content-moderator': '/admin/content',
      };
      navigate(roleRoutes[role] || '/admin', { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || 'Admin login failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl bg-white p-8 shadow-lg"
      >
        <div className="mb-6 text-center">
          <BrandLogo variant="auth" subtitle={t('Admin Console')} />
        </div>

        <h1 className="mb-2 text-2xl font-bold text-gray-900">
          {t('Admin Login')}
        </h1>

        <p className="mb-6 text-sm text-gray-500">
          {t('Sign in using your administrator credentials.')}
        </p>

        {error && (
          <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-600">
            {t(error)}
          </p>
        )}

        <label className="mb-2 block text-sm font-medium">
          {t('Email or username')}
        </label>
        <input
          type="text"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          required
          className="mb-4 w-full rounded-lg border p-3"
          placeholder={t('Enter admin email or username')}
        />

        <label className="mb-2 block text-sm font-medium">
          {t('Password')}
        </label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="mb-6 w-full rounded-lg border p-3"
          placeholder={t('Enter password')}
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-blue-700 p-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
        >
          {loading ? t('Signing in...') : t('Login as Admin')}
        </button>
      </form>
    </div>
  );
}