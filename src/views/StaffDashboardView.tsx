import React, { useState } from 'react';
import { useCampus } from '../context/CampusContext';
import { BuildingStatus } from '../types';

export function StaffDashboardView() {
  const {
    buildings,
    logs,
    reports,
    staffSession,
    witaTime,
    navigate,
    updateBuildingStatus,
    publishEvent,
    resolveReport,
    logoutStaff,
    resetAllData,
  } = useCampus();

  const [showAllBuildings, setShowAllBuildings] = useState(false);
  const [overrideReasonByBuilding, setOverrideReasonByBuilding] = useState<
    Record<string, string>
  >({});

  // Schedule event form state
  const [eventTitle, setEventTitle] = useState('');
  const [venueId, setVenueId] = useState('auditorium');
  const [startTime, setStartTime] = useState('13:00 WITA');
  const [endTime, setEndTime] = useState('15:00 WITA');
  const [audience, setAudience] = useState('Open to Public');
  const [markVenueEvent, setMarkVenueEvent] = useState(true);
  const [eventFeedback, setEventFeedback] = useState('');

  const featuredIds = ['cafelab', 'office-pib', 'auditorium'];
  const displayedBuildings = showAllBuildings
    ? buildings
    : buildings.filter((b) => featuredIds.includes(b.id));

  const openReports = reports.filter((r) => !r.resolved);

  const handleStatusChange = (buildingId: string, nextStatus: BuildingStatus) => {
    const customReason = overrideReasonByBuilding[buildingId];
    updateBuildingStatus(buildingId, nextStatus, customReason);
    if (customReason) {
      setOverrideReasonByBuilding((prev) => ({ ...prev, [buildingId]: '' }));
    }
  };

  const handlePublishEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim()) {
      setEventFeedback('Please enter an event title before publishing.');
      return;
    }
    publishEvent({
      title: eventTitle,
      venueId,
      startTime,
      endTime,
      audience,
      markVenueEvent,
    });
    setEventTitle('');
    setEventFeedback("Published to Today's Events and live campus map.");
    window.setTimeout(() => setEventFeedback(''), 4000);
  };

  return (
    <div className="bg-light-surface text-light-on-surface font-body min-h-screen flex flex-col">
      {/* Staff Portal Header */}
      <header className="bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-page-margin py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm sm:gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                explore
              </span>
            </div>
            <div>
              <span className="font-headline text-title-md text-light-on-surface">
                BITDeCNav · Staff Portal
              </span>
              <p className="font-body text-label-sm text-light-on-surface-variant">
                Signed in as {staffSession?.name || 'Adati'} (
                {staffSession?.role || 'Campus Admin'})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('map')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full border border-light-outline-variant text-light-primary hover:bg-light-surface-container-low font-body text-label-lg cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                map
              </span>
              <span>View Live Map</span>
            </button>
            <button
              type="button"
              onClick={() => {
                logoutStaff();
                navigate('login');
              }}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface font-body text-label-lg cursor-pointer whitespace-nowrap"
            >
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-page-margin py-4 sm:py-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-md sm:gap-gutter-lg items-start">
        {/* Left 7 cols: Quick Building Status Overrides & Update Log */}
        <section className="lg:col-span-7 flex flex-col gap-gutter-md sm:gap-gutter-lg">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 sm:p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div>
                <h1 className="font-headline text-headline-md text-light-on-surface">
                  Quick Building Status Control
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Override opening hours for sudden closures or confirm live status (WITA).
                </p>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
                {witaTime}
              </span>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {displayedBuildings.map((b) => {
                const subtitle =
                  b.overrideNote || `${b.hoursShort} · Updated ${b.lastUpdated}`;
                const subtitleTone =
                  b.status === 'closed'
                    ? 'text-on-status-closed-container'
                    : b.status === 'event'
                      ? 'text-on-status-event-container'
                      : 'text-light-on-surface-variant';

                return (
                  <div
                    key={b.id}
                    className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                      <div>
                        <h2 className="font-headline text-title-md text-light-on-surface">
                          {b.shortName === 'Office PIB' ? 'Office PIB' : b.name}
                        </h2>
                        <p className={`font-mono text-mono-sm ${subtitleTone}`}>
                          {subtitle}
                        </p>
                      </div>
                      <div className="flex items-center gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() => handleStatusChange(b.id, 'open')}
                          className={`px-gutter-md py-gutter-xs rounded-full font-body text-label-sm cursor-pointer transition-colors duration-state-change ease-state-change ${
                            b.status === 'open'
                              ? 'bg-status-open text-on-status-open'
                              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container'
                          }`}
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(b.id, 'closed')}
                          className={`px-gutter-md py-gutter-xs rounded-full font-body text-label-sm cursor-pointer transition-colors duration-state-change ease-state-change ${
                            b.status === 'closed'
                              ? 'bg-status-closed text-on-status-closed'
                              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container'
                          }`}
                        >
                          Closed
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(b.id, 'event')}
                          className={`px-gutter-md py-gutter-xs rounded-full font-body text-label-sm cursor-pointer transition-colors duration-state-change ease-state-change ${
                            b.status === 'event'
                              ? 'bg-status-event text-on-status-event'
                              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container'
                          }`}
                        >
                          Event
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={overrideReasonByBuilding[b.id] || ''}
                      onChange={(e) =>
                        setOverrideReasonByBuilding((prev) => ({
                          ...prev,
                          [b.id]: e.target.value,
                        }))
                      }
                      aria-label={`Optional status note for ${b.name}`}
                      placeholder="Optional note before clicking Open / Closed / Event..."
                      className="w-full rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-0 focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-gutter-xs">
              <button
                type="button"
                onClick={() => setShowAllBuildings((prev) => !prev)}
                className="font-body text-label-sm text-light-primary hover:underline cursor-pointer"
              >
                {showAllBuildings
                  ? 'Show priority buildings (3)'
                  : `Show all campus buildings (${buildings.length})`}
              </button>
              <button
                type="button"
                onClick={resetAllData}
                className="font-body text-label-sm text-light-on-surface-variant hover:text-light-on-surface hover:underline cursor-pointer"
              >
                Reset sample status
              </button>
            </div>
          </div>

          {/* Recent Status Update Log */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-md text-light-on-surface">
              Recent Status Log
            </h2>
            <div className="flex flex-col gap-gutter-xs">
              {logs.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`flex flex-wrap items-center justify-between gap-gutter-sm py-gutter-xs ${
                    idx < logs.length - 1 ? 'border-b border-light-outline-variant' : ''
                  }`}
                >
                  <span className="font-body text-body-md text-light-on-surface">
                    {entry.message}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
                    {entry.timestamp} · {entry.actor}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right 5 cols: Event Scheduling & Visitor Reports */}
        <aside className="lg:col-span-5 flex flex-col gap-gutter-lg">
          {/* Schedule Event Form */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Schedule an Event
            </h2>
            <form onSubmit={handlePublishEvent} className="flex flex-col gap-gutter-sm">
              <input
                type="text"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                aria-label="Event title"
                placeholder="Event title (e.g. Culinary Showcase)"
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-0 focus:outline-none"
              />
              <select
                value={venueId}
                onChange={(e) => setVenueId(e.target.value)}
                aria-label="Select venue"
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-0 focus:outline-none"
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <input
                  type="text"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  aria-label="Start time"
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-0 focus:outline-none"
                />
                <input
                  type="text"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  aria-label="End time"
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-0 focus:outline-none"
                />
              </div>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                aria-label="Select audience"
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-0 focus:outline-none"
              >
                <option value="Open to Public">Open to Public</option>
                <option value="Students & Guests">Students &amp; Guests</option>
                <option value="Residents Only">Residents Only</option>
              </select>
              <label className="flex items-center gap-gutter-sm py-gutter-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={markVenueEvent}
                  onChange={(e) => setMarkVenueEvent(e.target.checked)}
                  className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
                />
                <span className="font-body text-body-md text-light-on-surface-variant">
                  Mark venue status as Event on live map
                </span>
              </label>
              {eventFeedback && (
                <p className="font-body text-body-md text-on-status-open-container bg-status-open-container rounded-md px-gutter-md py-gutter-xs">
                  {eventFeedback}
                </p>
              )}
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg mt-gutter-xs transition-colors duration-state-change ease-state-change cursor-pointer"
              >
                Publish Event
              </button>
            </form>
          </div>

          {/* Visitor Reports Queue */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-md text-light-on-surface">
                Visitor Reports
              </h2>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-status-event-container text-on-status-event-container font-body text-label-sm">
                {openReports.length} Open
              </span>
            </div>

            {openReports.length === 0 ? (
              <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-md text-center">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  All visitor reports resolved. New reports from Building Detail appear here.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {openReports.map((rep) => (
                  <div
                    key={rep.id}
                    className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-md flex items-center justify-between gap-gutter-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-headline text-title-md text-light-on-surface">
                        {rep.buildingName}
                      </p>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        &ldquo;{rep.note}&rdquo;
                      </p>
                      <p className="font-mono text-mono-sm text-light-on-surface-variant mt-0.5 tabular-nums">
                        {rep.createdAt}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => resolveReport(rep.id)}
                      className="px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-sm shrink-0 cursor-pointer transition-colors duration-state-change ease-state-change"
                    >
                      Resolve
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
