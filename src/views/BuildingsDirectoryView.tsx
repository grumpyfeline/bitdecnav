import { useMemo, useState } from 'react';
import { BuildingPhoto } from '../components/BuildingPhoto';
import { StatusBadge } from '../components/StatusBadge';
import { TopNav } from '../components/TopNav';
import { useCampus } from '../context/CampusContext';
import { BuildingCategory } from '../types';

const CATEGORIES: Array<'all' | BuildingCategory> = [
  'all',
  'Dining & Cafe',
  'Academic & Halls',
  'Stay & Dorms',
  'Admin Offices',
];

export function BuildingsDirectoryView() {
  const { buildings, navigate, staffSession } = useCampus();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | BuildingCategory>('all');

  const filteredBuildings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return buildings.filter((b) => {
      const matchesCat = category === 'all' || b.category === category;
      const numCode = String(Number(b.code));
      const matchesQuery =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.legendName.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        numCode === q ||
        b.landmark.toLowerCase().includes(q) ||
        b.categoryShort.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [buildings, search, category]);

  return (
    <div className="bg-light-surface text-light-on-surface font-body min-h-screen flex flex-col">
      <TopNav activeNav="buildings" constrained />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-page-margin py-4 sm:py-gutter-xl flex flex-col gap-gutter-md sm:gap-gutter-lg">
        {/* Directory Header & Filters */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Campus Buildings Directory
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Check live availability, opening hours, and front photos before walking over.
            </p>
          </div>

          <form
            role="search"
            onSubmit={(e) => e.preventDefault()}
            className="flex items-center w-full md:w-80 bg-light-surface-container-lowest border border-light-outline-variant rounded-full px-gutter-md py-gutter-xs focus-within:border-light-primary"
          >
            <span
              className="material-symbols-outlined text-light-on-surface-variant mr-gutter-sm"
              aria-hidden="true"
            >
              search
            </span>
            <input
              id="dir-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Filter buildings"
              placeholder="Filter by name or landmark..."
              className="w-full bg-transparent border-none focus:ring-0 focus:outline-none font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant py-gutter-xs"
            />
          </form>
        </section>

        {/* Category Filter Buttons */}
        <div className="flex flex-wrap items-center gap-gutter-xs">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            const label =
              cat === 'all' ? `All Categories (${buildings.length})` : cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-gutter-md py-gutter-sm rounded-full font-body text-label-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-state-change ease-state-change ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* 3-Column Building Cards Grid */}
        {filteredBuildings.length === 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <p className="font-body text-body-lg text-light-on-surface-variant">
              No buildings match &ldquo;{search}&rdquo; in this category.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('all');
              }}
              className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg cursor-pointer"
            >
              Show All Buildings
            </button>
          </div>
        ) : (
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {filteredBuildings.map((b) => (
              <article
                key={b.id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden flex flex-col justify-between h-full"
              >
                <div>
                  <BuildingPhoto
                    building={b}
                    className="w-full h-44 object-cover"
                    iconSizeClass="text-display-md"
                  />
                  <div className="p-gutter-md flex flex-col gap-gutter-sm">
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div>
                        <h2 className="font-headline text-title-md text-light-on-surface">
                          <span className="font-mono text-mono-sm text-light-primary mr-1.5 tabular-nums">
                            #{Number(b.code)}
                          </span>
                          {b.name}
                        </h2>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {b.categoryShort} · {b.landmark.split('·')[0].trim()}
                        </p>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                    <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {b.hours} · Updated {b.lastUpdated.replace(' WITA', '')}
                    </p>
                  </div>
                </div>
                <div className="px-gutter-md pb-gutter-md flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => navigate('detail', { buildingId: b.id })}
                    className="flex-1 inline-flex items-center justify-center min-h-[40px] px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg transition-colors duration-state-change ease-state-change cursor-pointer whitespace-nowrap"
                  >
                    View Details
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('map', { buildingId: b.id, showRoute: false })}
                    className="inline-flex items-center justify-center min-h-[40px] px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant text-light-primary hover:bg-light-surface-container-low font-body text-label-lg transition-colors duration-state-change ease-state-change cursor-pointer whitespace-nowrap"
                  >
                    On Map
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
          <div className="flex items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => navigate('events')}
              className="font-body text-label-sm text-light-primary hover:underline cursor-pointer"
            >
              See Today&apos;s Events
            </button>
            <button
              type="button"
              onClick={() => navigate(staffSession ? 'dashboard' : 'login')}
              className="font-body text-label-sm text-light-primary hover:underline cursor-pointer"
            >
              {staffSession ? 'Staff Portal' : 'Staff Login'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
