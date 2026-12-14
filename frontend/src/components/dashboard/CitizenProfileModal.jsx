import { Briefcase, Camera, CheckCircle, Mail, MapPin, Save, User } from 'lucide-react';
import { Modal } from '../common/index';
import { languages } from '../../data/india';
import { useLanguage } from '../../context/LanguageContext';

export default function CitizenProfileModal({
  isOpen,
  onClose,
  profileForm,
  setProfileForm,
  states,
  districts,
  profilePhotoName,
  onSelectPhoto,
  onSaveProfile,
  savingProfile,
  saved,
  profileError,
  profileCompletion,
}) {
  const { t } = useLanguage();

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('Edit Profile')}>
      <div className="space-y-5">
        <div className="rounded-xl border border-navy-100 bg-warm-50 p-4">
          <div className="flex items-center justify-between gap-3 text-xs font-semibold text-navy-600">
            <span>{t('Profile Completion')}</span>
            <span className="font-bold text-saffron-700">{profileCompletion}%</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-navy-100">
            <div
              className="h-full rounded-full bg-saffron-500 transition-all"
              style={{ width: `${profileCompletion}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-navy-500">
            {t('Update your personal details and preferences.')}
          </p>
        </div>

        <form onSubmit={onSaveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-navy-700">
              {t('Full Name')}
              <div className="relative mt-1.5">
                <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="input-field !pl-10"
                />
              </div>
            </label>

            <label className="block text-sm font-semibold text-navy-700">
              {t('Email Address')}
              <div className="relative mt-1.5">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
                <input
                  type="email"
                  value={profileForm.email}
                  readOnly
                  className="input-field !pl-10 bg-navy-50/70"
                />
              </div>
            </label>

            <label className="block text-sm font-semibold text-navy-700">
              {t('Profession')}
              <div className="relative mt-1.5">
                <Briefcase className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
                <input
                  type="text"
                  value={profileForm.profession}
                  onChange={(e) => setProfileForm({ ...profileForm, profession: e.target.value })}
                  className="input-field !pl-10"
                />
              </div>
            </label>

            <label className="block text-sm font-semibold text-navy-700">
              {t('City / Village')}
              <div className="relative mt-1.5">
                <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
                <input
                  value={profileForm.city}
                  onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                  className="input-field !pl-10"
                />
              </div>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-navy-700">
              {t('State / UT')}
              <select
                value={profileForm.state_id}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    state_id: e.target.value,
                    state: states.find((state) => String(state.id) === e.target.value)?.name || '',
                    district_id: '',
                    district: '',
                  })
                }
                className="input-field mt-1.5"
              >
                <option value="">{t('Select state')}</option>
                {states.map((state) => (
                  <option key={state.id} value={state.id}>
                    {state.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-semibold text-navy-700">
              {t('District')}
              <select
                value={profileForm.district_id}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    district_id: e.target.value,
                    district: districts.find((district) => String(district.id) === e.target.value)?.name || '',
                  })
                }
                disabled={!profileForm.state_id}
                className="input-field mt-1.5"
              >
                <option value="">{t('Select district')}</option>
                {districts.map((district) => (
                  <option key={district.id} value={district.id}>
                    {district.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-sm font-semibold text-navy-700">
            {t('Preferred Language')}
            <select
              value={profileForm.language}
              onChange={(e) =>
                setProfileForm({
                  ...profileForm,
                  language: e.target.value,
                })
              }
              className="input-field mt-1.5"
            >
              <option value="">{t('Select language')}</option>
              {languages.map((language) => (
                <option key={language} value={language}>
                  {language}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-semibold text-navy-700">
            {t('Profile Picture')}
            <div className="relative mt-1.5">
              <Camera className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  onSelectPhoto(file);
                }}
                className="input-field !pl-10 text-sm"
              />
            </div>

            {profilePhotoName && (
              <span className="mt-1.5 block text-xs text-navy-500">
                {t('{filename} — ready to upload.', { filename: profilePhotoName })}
              </span>
            )}
          </label>

          {profileError && (
            <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {profileError}
            </p>
          )}

          {saved && (
            <div className="inline-flex items-center gap-2 rounded-xl bg-growth-50 px-3.5 py-2 text-sm font-semibold text-growth-700">
              <CheckCircle className="h-4 w-4" />
              {t('Profile saved successfully!')}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-navy-100 pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="btn-secondary !py-2.5">
              {t('Close')}
            </button>
            <button type="submit" disabled={savingProfile} className="btn-primary !py-2.5 disabled:opacity-60">
              <Save className="h-4 w-4" />
              {savingProfile ? t('Saving...') : t('Save Changes')}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
