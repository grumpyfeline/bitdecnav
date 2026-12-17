import { useMemo, useState } from 'react';
import { TopNav } from '../components/TopNav';
import { useCampus } from '../context/CampusContext';

type EventFilter = 'all' | 'now' | 'public';

export function TodaysEventsView() {
  const { events, navigate } = useCampus();
  const [filter, setFilter] = useState<EventFilter>('all');

  const nowCount = useMemo(
    () => events.filter((e) => e.timing === 'now').length,
    [events]
  );
  const publicCount = useMemo(
    () => events.filter((e) => e.isPublic).length,
    [events]
  );

  const filteredEvents = useMemo(() => {
    if (filter === 'now') return events.filter((e) => e.timing === 'now');
    if (filter === 'public') return events.filter((e) => e.isPublic);
    return events;
  }, [events, filter]);

  return (
    <div className="bg-light-surface text-light-on-surface font-body min-h-screen flex flex-col">
      <TopNav activeNav="events" constrained />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-page-margin py-4 sm:py-gutter-xl flex flex-col gap-gutter-md sm:gap-gutter-lg">
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Today&apos;s Campus Events
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Thursday, 17 Dec · All times in Bali local time (WITA). Tap any event to
              highlight its venue on the map.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-gutter-md py-gutter-sm rounded-full font-body text-label-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-state-change ease-state-change ${
                filter === 'all'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              All Events ({events.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('now')}
              className={`px-gutter-md py-gutter-sm rounded-full font-body text-label-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-state-change ease-state-change ${
                filter === 'now'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              Happening Now ({nowCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('public')}
              className={`px-gutter-md py-gutter-sm rounded-full font-body text-label-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-state-change ease-state-change ${
                filter === 'public'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              Public Open ({publicCount})
            </button>
          </div>
        </section>

        {filteredEvents.length === 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <p className="font-body text-body-lg text-light-on-surface-variant">
              No events match this filter right now.
            </p>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg cursor-pointer"
            >
              Show All Events
            </button>
          </div>
        ) : (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
            {filteredEvents.map((evt) => (
              <article
                key={evt.id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full"
              >
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    {evt.timing === 'now' ? (
                      <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-status-event-container text-on-status-event-container">
                        <span
                          className="w-2 h-2 rounded-full bg-status-event"
                          aria-hidden="true"
                        />
                        <span className="font-body text-label-sm">Happening Now</span>
                      </span>
                    ) : evt.timing === 'upcoming' ? (
                      <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container">
                        <span className="font-body text-label-sm">Upcoming</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface-variant">
                        <span className="font-body text-label-sm">Internal</span>
                      </span>
                    )}
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {evt.startTime} – {evt.endTime}
                    </span>
                  </div>
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    {evt.title}
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Organiser: {evt.organiser} · {evt.audience}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-gutter-sm sm:gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
                  <div className="flex items-center gap-gutter-xs text-light-on-surface min-w-0">
                    <span
                      className="material-symbols-outlined text-title-md text-light-primary shrink-0"
                      aria-hidden="true"
                    >
                      location_on
                    </span>
                    <span className="font-body text-label-lg truncate">
                      {evt.venueName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      navigate('map', { buildingId: evt.venueId, showRoute: true })
                    }
                    className="inline-flex items-center gap-gutter-xs min-h-[40px] px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg transition-colors duration-state-change ease-state-change cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      map
                    </span>
                    <span>Show on Map</span>
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>

      <footer className="bg-light-surface-container-low border-t border-light-outline-variant">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-page-margin py-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm sm:gap-gutter-md">
          <span className="font-body text-body-md text-light-on-surface-variant">
            Front Office: Main Lobby Desk (ext. 100) · PIB Information (ext. 102)
          </span>
          <button
            type="button"
            onClick={() => navigate('map')}
            className="font-body text-label-sm text-light-primary hover:underline cursor-pointer"
          >
            Return to Campus Map
          </button>
        </div>
      </footer>
    </div>
  );
}
