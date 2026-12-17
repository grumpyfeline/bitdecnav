import React, { useState } from 'react';
import { useCampus } from '../context/CampusContext';

export function StaffLoginView() {
  const { navigate, loginStaff } = useCampus();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid campus email address.');
      return;
    }
    if (!password.trim()) {
      setError('Please enter your staff password.');
      return;
    }
    setError('');
    loginStaff(cleanEmail);
    navigate('dashboard');
  };

  const handleQuickDemo = () => {
    setEmail('adati@bitdec.ac.id');
    setPassword('bitdec-admin');
    setError('');
  };

  return (
    <div className="bg-light-surface text-light-on-surface font-body min-h-screen flex flex-col justify-between relative">
      <div className="px-3 sm:px-page-margin pt-4 sm:pt-gutter-lg">
        <button
          type="button"
          onClick={() => navigate('map')}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low cursor-pointer transition-colors duration-state-change ease-state-change"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span className="font-body text-label-lg">Back to Campus Map</span>
        </button>
      </div>

      <main className="flex-1 flex items-center justify-center px-3 sm:px-page-margin py-6 sm:py-gutter-xl">
        <section className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 sm:p-gutter-xl shadow-md flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs text-center items-center">
            <div className="w-12 h-12 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center mb-gutter-xs">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                admin_panel_settings
              </span>
            </div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Staff &amp; Admin Portal
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Sign in to update building availability, schedule events, and review visitor
              reports.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="staff-email"
                className="font-body text-label-sm text-light-on-surface"
              >
                Campus Email
              </label>
              <input
                id="staff-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="adati@bitdec.ac.id"
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-0 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="staff-password"
                className="font-body text-label-sm text-light-on-surface"
              >
                Password
              </label>
              <input
                id="staff-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-0 focus:outline-none"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="font-body text-body-md text-on-status-closed-container bg-status-closed-container rounded-md px-gutter-md py-gutter-xs"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg transition-colors duration-state-change ease-state-change mt-gutter-xs cursor-pointer"
            >
              Sign In to Dashboard
            </button>

            <button
              type="button"
              onClick={handleQuickDemo}
              className="font-body text-label-sm text-light-primary hover:underline text-center cursor-pointer"
            >
              Fill sample credentials (adati@bitdec.ac.id)
            </button>
          </form>

          <div className="bg-light-surface-container-low rounded-md p-gutter-md">
            <p className="font-body text-body-md text-light-on-surface-variant">
              Staff and Campus Admin accounts are assigned by an Administrator. Contact{' '}
              <strong>PIB Information (ext. 102)</strong> for account setup.
            </p>
          </div>
        </section>
      </main>

      <footer className="px-page-margin pb-gutter-lg text-center">
        <span className="font-body text-label-sm text-light-on-surface-variant">
          BITDeCNav · Campus Facility Information Service
        </span>
      </footer>
    </div>
  );
}
