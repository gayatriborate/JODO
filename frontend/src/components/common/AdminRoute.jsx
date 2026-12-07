
import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { changeAdminPassword, getAdmin } from '../../services/auth';

export default function AdminRoute({ children }) {
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [adminRole, setAdminRole] = useState('');
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const token = localStorage.getItem('jodo_admin_token');

    if (!token) {
      setLoading(false);
      return;
    }

    getAdmin()
      .then((response) => {
        const admin = response.data?.admin;

        if (admin && admin.status === 'active') {
          setAdminRole(admin.role || '');
          setMustChangePassword(Boolean(admin.must_change_password));
          setAuthorized(true);
        } else {
          localStorage.removeItem('jodo_admin_token');
        }
      })
      .catch(() => {
        localStorage.removeItem('jodo_admin_token');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-slate-600">
          Checking admin access...
        </p>
      </div>
    );
  }

  if (!authorized) {
    return <Navigate to="/admin/login" replace />;
  }

  const rolePath = {
    'super-admin': '/admin/super',
    'national-administrator': '/admin/national',
    'state-administrator': '/admin/state',
    'district-administrator': '/admin/district',
    'community-coordinator': '/admin/community',
    'content-moderator': '/admin/content',
  };
  const requiredPath = rolePath[adminRole];
  if (requiredPath && !location.pathname.startsWith(requiredPath) && location.pathname !== '/admin') {
    return <Navigate to={requiredPath} replace />;
  }

  if (mustChangePassword) {
    const handlePasswordChange = async (event) => {
      event.preventDefault();
      setPasswordError('');
      setPasswordSuccess('');

      if (newPassword !== confirmPassword) {
        setPasswordError('The new passwords do not match.');
        return;
      }

      setPasswordLoading(true);
      try {
        const response = await changeAdminPassword(currentPassword, newPassword);
        setMustChangePassword(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPasswordSuccess(response.data?.message || 'Password changed successfully.');
      } catch (error) {
        setPasswordError(error.response?.data?.message || 'Unable to change password.');
      } finally {
        setPasswordLoading(false);
      }
    };

    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
        <form onSubmit={handlePasswordChange} className="w-full max-w-md rounded-xl bg-white p-8 shadow-lg">
          <h1 className="mb-2 text-2xl font-bold text-gray-900">Change your temporary password</h1>
          <p className="mb-6 text-sm text-gray-600">Set a new password before continuing to the admin dashboard.</p>
          {passwordError && <p role="alert" className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">{passwordError}</p>}
          {passwordSuccess && <p role="status" className="mb-4 rounded bg-green-50 p-3 text-sm text-green-700">{passwordSuccess}</p>}
          <label className="mb-2 block text-sm font-medium" htmlFor="current-admin-password">Temporary password</label>
          <input id="current-admin-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="mb-4 w-full rounded-lg border p-3" />
          <label className="mb-2 block text-sm font-medium" htmlFor="new-admin-password">New password</label>
          <input id="new-admin-password" type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mb-4 w-full rounded-lg border p-3" />
          <label className="mb-2 block text-sm font-medium" htmlFor="confirm-admin-password">Confirm new password</label>
          <input id="confirm-admin-password" type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mb-6 w-full rounded-lg border p-3" />
          <button type="submit" disabled={passwordLoading} className="w-full rounded-lg bg-blue-700 p-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
            {passwordLoading ? 'Saving...' : 'Change password'}
          </button>
        </form>
      </div>
    );
  }

  return children;
}
