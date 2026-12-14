
import { useCallback, useEffect, useState } from 'react';
import {
  Settings,
  CreditCard,
  Upload,
  RefreshCw,
  Eye,
  CheckCircle,
  XCircle,
  Clock,
  Image as ImageIcon,
  LoaderCircle,
} from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

const ADMIN_SETTINGS_URL = '/api/admin/community-payment/settings';
const PAYMENTS_URL = '/api/admin/community-payments';
const QR_URL = '/api/community-payment/qr';

const getAdminHeaders = () => {
  const token = localStorage.getItem('jodo_admin_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const getErrorMessage = (error) =>
  error.response?.data?.message ||
  error.response?.data?.errors?.upi_qr?.[0] ||
  error.response?.data?.errors?.joining_fee?.[0] ||
  'Something went wrong. Please try again.';

const formatDate = (value, locale = 'en-IN') => {
  if (!value) return '—';
  return new Date(value).toLocaleString(locale);
};

const statusStyle = {
  pending: 'bg-amber-100 text-amber-700',
  approved: 'bg-emerald-100 text-emerald-700',
  rejected: 'bg-red-100 text-red-700',
};

export default function AdminCommunityPayments() {
  const { t, intlLocale } = useLanguage();
  const [activeTab, setActiveTab] = useState('requests');

  // Payment settings
  const [joiningFee, setJoiningFee] = useState('1000');
  const [qrFile, setQrFile] = useState(null);
  const [qrPreview, setQrPreview] = useState('');
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState(null);

  // Payment requests
  const [payments, setPayments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentsError, setPaymentsError] = useState('');
  const [actionId, setActionId] = useState(null);

  // Screenshot preview
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [screenshotLoading, setScreenshotLoading] = useState(false);
  const [screenshotError, setScreenshotError] = useState('');

  const loadSettings = useCallback(async () => {
  setSettingsLoading(true);
  setSettingsNotice(null);

  try {
    // Step 1: Fetch payment settings
    const response = await api.get(ADMIN_SETTINGS_URL, {
      headers: getAdminHeaders(),
    });

    const settings = response.data?.settings || {};

    setJoiningFee(String(settings.joining_fee ?? 1000));

    // Step 2: Fetch QR image if available
    if (settings.upi_qr_path) {
      const qrResponse = await api.get(QR_URL, {
        responseType: 'blob',
      });

      // Check whether QR response is empty
      if (!qrResponse.data || qrResponse.data.size === 0) {
        throw new Error('QR image response is empty.');
      }

      // Check whether response is an image
      if (!qrResponse.data.type.startsWith('image/')) {
        throw new Error('QR API did not return a valid image.');
      }

      // Create image preview URL
      const url = URL.createObjectURL(qrResponse.data);

      setQrPreview((oldUrl) => {
        if (oldUrl) {
          URL.revokeObjectURL(oldUrl);
        }

        return url;
      });
    } else {
      // Clear old QR preview if no QR is available
      setQrPreview((oldUrl) => {
        if (oldUrl) {
          URL.revokeObjectURL(oldUrl);
        }

        return '';
      });
    }
  } catch (error) {
    console.error('Load Payment Settings Error:', error);

    setSettingsNotice({
      type: 'error',
      message: t(error.message || getErrorMessage(error)),
    });
  } finally {
    setSettingsLoading(false);
  }
}, []);

  const loadPayments = useCallback(async () => {
    setPaymentsLoading(true);
    setPaymentsError('');

    try {
      const response = await api.get(PAYMENTS_URL, {
        headers: getAdminHeaders(),
        params: {
          status: statusFilter === 'all' ? undefined : statusFilter,
          per_page: 100,
        },
      });

      const result = response.data;
      setPayments(Array.isArray(result?.data) ? result.data : []);
    } catch (error) {
      setPaymentsError(t(getErrorMessage(error)));
    } finally {
      setPaymentsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadSettings();
    return () => {
      if (qrPreview) URL.revokeObjectURL(qrPreview);
    };
    // Initial settings load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activeTab === 'requests') loadPayments();
  }, [activeTab, loadPayments]);

  useEffect(() => {
    return () => {
      if (screenshotUrl) URL.revokeObjectURL(screenshotUrl);
    };
  }, [screenshotUrl]);

  const handleQrChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setSettingsNotice({
        type: 'error',
        message: t('Please select a JPG, PNG or WEBP image.'),
      });
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setSettingsNotice({
        type: 'error',
        message: t('QR image must be smaller than 5 MB.'),
      });
      event.target.value = '';
      return;
    }

    setQrFile(file);

    const preview = URL.createObjectURL(file);
    setQrPreview((oldUrl) => {
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      return preview;
    });

    setSettingsNotice(null);
  };

  const saveSettings = async (event) => {
    event.preventDefault();

    if (!joiningFee || Number(joiningFee) < 1) {
      setSettingsNotice({
        type: 'error',
        message: t('Please enter a valid joining fee.'),
      });
      return;
    }

    setSettingsSaving(true);
    setSettingsNotice(null);

    try {
      const formData = new FormData();
      formData.append('joining_fee', joiningFee);

      if (qrFile) {
        formData.append('upi_qr', qrFile);
      }

      const response = await api.post(ADMIN_SETTINGS_URL, formData, {
        headers: getAdminHeaders(),
      });

      setQrFile(null);
      setSettingsNotice({
        type: 'success',
        message: t(
          response.data?.message ||
          'Payment settings updated successfully.'
        ),
      });

      await loadSettings();
    } catch (error) {
      setSettingsNotice({
        type: 'error',
        message: t(getErrorMessage(error)),
      });
    } finally {
      setSettingsSaving(false);
    }
  };

  const openScreenshot = async (paymentId) => {
  setScreenshotLoading(true);
  setScreenshotError('');

  setScreenshotUrl((oldUrl) => {
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    return '';
  });

  try {
    const response = await api.get(
      `${PAYMENTS_URL}/${paymentId}/screenshot`,
      {
        headers: getAdminHeaders(),
        responseType: 'blob',
      }
    );

    const blob = response.data;

    if (!blob || blob.size === 0) {
      throw new Error('Screenshot file is empty.');
    }

    if (!blob.type.startsWith('image/')) {
      throw new Error(
        'Server did not return a valid screenshot image.'
      );
    }

    const url = URL.createObjectURL(blob);
    setScreenshotUrl(url);

  } catch (error) {
    console.error('Payment Screenshot Error:', error);

    setScreenshotError(
      t(error.message || getErrorMessage(error))
    );
  } finally {
    setScreenshotLoading(false);
  }
};

  const closeScreenshot = () => {
    setScreenshotUrl((oldUrl) => {
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      return '';
    });
    setScreenshotError('');
  };

  const approvePayment = async (paymentId) => {
    const confirmed = window.confirm(
      t('Are you sure you want to approve this payment?')
    );
    if (!confirmed) return;

    setActionId(paymentId);
    setPaymentsError('');

    try {
      await api.patch(
        `${PAYMENTS_URL}/${paymentId}/approve`,
        {},
        { headers: getAdminHeaders() }
      );

      await loadPayments();
    } catch (error) {
      setPaymentsError(t(getErrorMessage(error)));
    } finally {
      setActionId(null);
    }
  };

  const rejectPayment = async (paymentId) => {
    const rejectionReason = window.prompt(
      t('Enter the reason for rejecting this payment:')
    );

    if (!rejectionReason?.trim()) return;

    setActionId(paymentId);
    setPaymentsError('');

    try {
      await api.patch(
        `${PAYMENTS_URL}/${paymentId}/reject`,
        { rejection_reason: rejectionReason.trim() },
        { headers: getAdminHeaders() }
      );

      await loadPayments();
    } catch (error) {
      setPaymentsError(t(getErrorMessage(error)));
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-navy-900">
          {t('Community Payments')}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {t('Manage joining fees, UPI QR and community payment requests.')}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('requests')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${
            activeTab === 'requests'
              ? 'bg-navy-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          <CreditCard size={17} />
          {t('Payment Requests')}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${
            activeTab === 'settings'
              ? 'bg-navy-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          <Settings size={17} />
          {t('Payment Settings')}
        </button>
      </div>

      {/* PAYMENT SETTINGS */}
      {activeTab === 'settings' && (
        <div className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-navy-900">
              {t('Community Payment Settings')}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {t('Set the amount users must pay when joining another community.')}
            </p>
          </div>

          {settingsNotice && (
            <div
              className={`mb-5 rounded-xl p-3 text-sm ${
                settingsNotice.type === 'success'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {settingsNotice.message}
            </div>
          )}

          {settingsLoading ? (
            <div className="flex items-center gap-2 py-8 text-slate-500">
              <LoaderCircle className="animate-spin" size={20} />
              {t('Loading payment settings...')}
            </div>
          ) : (
            <form onSubmit={saveSettings} className="space-y-6">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">
                  {t('Community Joining Fee (₹)')}
                </span>
                <input
                  type="number"
                  min="1"
                  max="1000000"
                  step="0.01"
                  required
                  value={joiningFee}
                  onChange={(event) => setJoiningFee(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder={t('Enter joining fee')}
                />
              </label>

              <div>
                <p className="mb-2 text-sm font-semibold text-slate-700">
                  {t('UPI QR Code')}
                </p>

                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center hover:border-blue-400">
                  <Upload size={26} className="mb-2 text-slate-500" />
                  <span className="text-sm font-semibold text-slate-700">
                    {t('Upload or change UPI QR')}
                  </span>
                  <span className="mt-1 text-xs text-slate-500">
                    {t('JPG, PNG or WEBP • Maximum 5 MB')}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleQrChange}
                    className="hidden"
                  />
                </label>

                {qrPreview ? (
                  <div className="mt-5">
                    <p className="mb-2 text-sm font-semibold text-slate-700">
                      {t('QR Preview')}
                    </p>
                    <img
                      src={qrPreview}
                      alt={t('Community payment UPI QR')}
                      className="h-64 w-64 rounded-xl border border-slate-200 bg-white object-contain p-2"
                    />
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-700">
                    {t('No UPI QR code is configured yet. Upload a QR code before accepting paid community joins.')}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={settingsSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {settingsSaving ? (
                  <LoaderCircle size={18} className="animate-spin" />
                ) : (
                  <CheckCircle size={18} />
                )}
                {settingsSaving ? t('Saving...') : t('Save Payment Settings')}
              </button>
            </form>
          )}
        </div>
      )}

      {/* PAYMENT REQUESTS */}
      {activeTab === 'requests' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-navy-900">
                {t('User Payment Requests')}
              </h3>
              <p className="text-sm text-slate-500">
                {t('Check uploaded payment proof before approving a join request.')}
              </p>
            </div>

            <button
              type="button"
              onClick={loadPayments}
              disabled={paymentsLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw
                size={16}
                className={paymentsLoading ? 'animate-spin' : ''}
              />
              {t('Refresh')}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {['pending', 'approved', 'rejected', 'all'].map((status) => (
              <button
                type="button"
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${
                  statusFilter === status
                    ? 'bg-navy-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {status === 'all' ? t('All Payments') : t(status)}
              </button>
            ))}
          </div>

          {paymentsError && (
            <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {paymentsError}
            </div>
          )}

          {paymentsLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-slate-500">
              <LoaderCircle className="animate-spin" size={20} />
              {t('Loading payment requests...')}
            </div>
          ) : payments.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <ImageIcon className="mx-auto mb-3 text-slate-400" size={32} />
              <p className="font-semibold text-slate-700">
                {t('No payment requests found.')}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {t('Requests will appear here after users submit payment screenshots.')}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {payments.map((payment) => (
                <div
                  key={payment.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-navy-900">
                        {payment.user?.name || t('User')}
                      </p>
                      <p className="text-sm text-slate-500">
                        {payment.user?.email || '—'}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                        statusStyle[payment.status] ||
                        'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {t(payment.status)}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <p className="text-xs text-slate-500">{t('Community')}</p>
                      <p className="font-semibold text-slate-800">
                        {payment.community?.name || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">{t('Amount')}</p>
                      <p className="font-semibold text-slate-800">
                        ₹{payment.amount ?? '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">
                        {t('Transaction Reference')}
                      </p>
                      <p className="break-all font-semibold text-slate-800">
                        {payment.transaction_reference || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">{t('Submitted At')}</p>
                      <p className="font-semibold text-slate-800">
                        {formatDate(payment.created_at, intlLocale)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => openScreenshot(payment.id)}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye size={16} />
                      {t('View Screenshot')}
                    </button>

                    {payment.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => approvePayment(payment.id)}
                          disabled={actionId === payment.id}
                          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <CheckCircle size={16} />
                          {actionId === payment.id ? t('Please wait...') : t('Approve')}
                        </button>

                        <button
                          type="button"
                          onClick={() => rejectPayment(payment.id)}
                          disabled={actionId === payment.id}
                          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                        >
                          <XCircle size={16} />
                          {t('Reject')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SCREENSHOT MODAL */}
      {(screenshotLoading || screenshotUrl || screenshotError) && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
          onClick={closeScreenshot}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeScreenshot}
              className="absolute right-4 top-4 rounded-lg px-3 py-1 text-xl text-slate-500 hover:bg-slate-100"
              aria-label={t('Close screenshot')}
            >
              ×
            </button>

            <h3 className="mb-4 pr-10 text-lg font-bold text-navy-900">
              {t('Payment Screenshot')}
            </h3>

            {screenshotLoading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-slate-500">
                <LoaderCircle className="animate-spin" size={22} />
                {t('Loading screenshot...')}
              </div>
            ) : screenshotError ? (
              <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
                {screenshotError}
              </div>
            ) : (
              <img
                src={screenshotUrl}
                alt={t('User payment screenshot')}
                className="mx-auto max-h-[70vh] max-w-full rounded-xl object-contain"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
