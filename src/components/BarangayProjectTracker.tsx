import { useEffect, useMemo, useState } from 'react';
import { BARANGAYS_DATA } from '../data/municipalInfo';
import { openDpwhPopup } from '../lib/utils';
import Container from './v2/ui/Container';
import Eyebrow from './v2/ui/Eyebrow';
import Flag from './v2/ui/Flag';
import SectionHeader from './v2/ui/SectionHeader';
import { useLanguage } from '../contexts/LanguageContext';
import { InfrastructureProject } from '../types/civic';

interface GaaProject {
  famKey: string;
  name: string;
  department: string;
  years?: Record<string, number>;
  fy2024Php: number;
  fy2025Php: number;
  fy2026Php: number;
}

interface HgabProject {
  id: string;
  dataset: string;
  title: string;
  program: string | null;
  statusLabel: string;
  nepPhp: number | null;
  housePhp: number | null;
  housePdfUrl: string | null;
  detailUrl: string | null;
}

interface NationalBudgetPayload {
  gaaProjects: GaaProject[];
  hgab2027Projects: HgabProject[];
}

function formatPhp(amount: number | null | undefined): string {
  if (typeof amount !== 'number' || Number.isNaN(amount) || amount <= 0) return '—';
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

function normalizeProjectText(text: string): string {
  return text
    .toLowerCase()
    .replace(/san pedo ili|san pedro 2i/g, 'san pedro ili')
    .replace(/pinadangan east/g, 'pindangan east')
    .replace(/multi\s*-?\s*purpose/g, 'multipurpose')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const MATCH_STOP_WORDS = new Set([
  'of',
  'the',
  'and',
  'in',
  'at',
  'to',
  'for',
  'with',
  'w',
  'brgy',
  'barangay',
  'alcala',
  'pangasinan',
  'construction',
  'rehabilitation',
  'repair',
  'improvement',
  'concreting',
  'building',
]);

function significantTokens(text: string): string[] {
  return normalizeProjectText(text)
    .split(' ')
    .filter((w) => w.length > 2 && !MATCH_STOP_WORDS.has(w));
}

function findMatchingDpwh(
  g: GaaProject,
  dpwhProjects: InfrastructureProject[]
): InfrastructureProject | undefined {
  const gNorm = normalizeProjectText(g.name);
  const gTokens = new Set(significantTokens(g.name));
  const gYears = Object.entries(g.years || {})
    .filter(([, v]) => Number(v) > 0)
    .map(([yr, amt]) => ({ yr, amt: Number(amt) }));

  return dpwhProjects.find((d) => {
    if ((d.fundingSource || '').toLowerCase().includes('non-standalone gaa')) {
      return false;
    }

    const dNorm = normalizeProjectText(`${d.name} ${d.barangay}`);
    const dYearMatch = d.projectDate.match(/\b(20\d{2})\b/);
    const dYear = dYearMatch ? dYearMatch[1] : null;

    if (d.gaaAllocation && dYear) {
      const yrMatch = gYears.find((y) => y.yr === dYear && y.amt === d.gaaAllocation);
      if (!yrMatch) return false;
    } else if (dYear) {
      const hasYear = gYears.some((y) => y.yr === dYear);
      if (!hasYear) return false;
    }

    const brgy = normalizeProjectText(d.barangay);
    const isMunicipalWide =
      !brgy || brgy.includes('municipal wide') || brgy.includes('agno river');
    if (isMunicipalWide) {
      if (!d.gaaAllocation) return false;
    } else {
      const brgyParts = brgy.split(' ').filter((w) => w.length > 2);
      const hasBrgy = brgyParts.every((part) => gNorm.includes(part));
      if (!hasBrgy) return false;
    }

    // Disambiguate projects in the same barangay and year
    const keywords = [
      'covered court',
      'elementary school',
      'national high school',
      'integrated school',
      'central school',
      'school building',
      'fmr',
      'road',
      'flood control',
      'earthdike',
      'riverbank',
      'river bank',
      'revetment',
      'drainage',
      'evacuation',
      'senior citizens',
      'day care',
      'multipurpose',
      'bridge',
    ];
    for (const kw of keywords) {
      if (dNorm.includes(kw) && !gNorm.includes(kw)) {
        if (kw === 'road' && gNorm.includes('fmr')) continue;
        return false;
      }
      if (gNorm.includes(kw) && !dNorm.includes(kw)) {
        if (kw === 'road' && dNorm.includes('fmr')) continue;
        if (kw === 'covered court' && dNorm.includes('multipurpose')) continue;
        return false;
      }
    }

    if (!d.gaaAllocation) {
      const dTokens = significantTokens(d.name);
      const overlap = dTokens.filter((token) => gTokens.has(token)).length;
      if (overlap < Math.max(2, Math.ceil(dTokens.length * 0.5))) {
        return false;
      }
    }

    return true;
  });
}

function matchesBarangay(text: string, barangayName: string): boolean {
  const hay = text.toLowerCase();
  const needle = barangayName.toLowerCase();
  if (hay.includes(needle)) return true;
  // Handle common Pindangan / San Pedro variants in official records
  if (
    needle === 'pindangan centro' &&
    hay.includes('pindangan') &&
    !hay.includes('pindangan east') &&
    !hay.includes('pindangan west') &&
    !hay.includes('pinadangan east')
  ) {
    return true;
  }
  if (needle === 'pindangan east' && hay.includes('pinadangan east')) return true;
  if (needle === 'san pedro ili' && (hay.includes('san pedo ili') || hay.includes('san pedro 2i'))) return true;
  return false;
}

function extractYear(projectDate: string): string | null {
  const m = projectDate.match(/\b(20\d{2})\b/);
  return m ? m[1] : null;
}

function getGaaYearAmount(g: GaaProject, yr: string): number {
  if (g.years && typeof g.years[yr] === 'number') return Number(g.years[yr]) || 0;
  if (yr === '2024') return Number(g.fy2024Php) || 0;
  if (yr === '2025') return Number(g.fy2025Php) || 0;
  if (yr === '2026') return Number(g.fy2026Php) || 0;
  return 0;
}

function getGaaLatestYear(g: GaaProject): number {
  const yrs = Object.entries(g.years || {})
    .filter(([, amt]) => Number(amt) > 0)
    .map(([yr]) => Number(yr))
    .filter((n) => !Number.isNaN(n));
  if (yrs.length > 0) return Math.max(...yrs);
  if (g.fy2026Php > 0) return 2026;
  if (g.fy2025Php > 0) return 2025;
  if (g.fy2024Php > 0) return 2024;
  return 0;
}

export default function BarangayProjectTracker({
  dpwhProjects,
}: {
  dpwhProjects: InfrastructureProject[];
}) {
  const { t } = useLanguage();
  const [national, setNational] = useState<NationalBudgetPayload | null>(null);
  const [selectedBarangay, setSelectedBarangay] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/data/national-budget-alcala.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: NationalBudgetPayload | null) => {
        if (active && data) setNational(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    if ((national?.hgab2027Projects || []).length > 0) years.add('2027');
    for (const g of national?.gaaProjects || []) {
      for (const [yr, amt] of Object.entries(g.years || {})) {
        if (Number(amt) > 0) years.add(yr);
      }
      if (g.fy2024Php > 0) years.add('2024');
      if (g.fy2025Php > 0) years.add('2025');
      if (g.fy2026Php > 0) years.add('2026');
    }
    for (const d of dpwhProjects) {
      const yr = extractYear(d.projectDate);
      if (yr) years.add(yr);
    }
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [national, dpwhProjects]);

  const barangayCounts = useMemo(() => {
    const sorted = [...BARANGAYS_DATA].sort((a, b) => a.name.localeCompare(b.name));
    return sorted.map((b) => {
      const hgabCount =
        selectedYear === 'all' || selectedYear === '2027'
          ? (national?.hgab2027Projects || []).filter((p) =>
              matchesBarangay(p.title, b.name)
            ).length
          : 0;
      const gaaCount = (national?.gaaProjects || []).filter(
        (g) =>
          matchesBarangay(g.name, b.name) &&
          (selectedYear === 'all' || getGaaYearAmount(g, selectedYear) > 0)
      ).length;
      const dpwhCount = dpwhProjects.filter(
        (d) =>
          (matchesBarangay(d.barangay, b.name) || matchesBarangay(d.name, b.name)) &&
          (selectedYear === 'all' || extractYear(d.projectDate) === selectedYear)
      ).length;
      return {
        name: b.name,
        psgcCode: b.psgcCode,
        total: hgabCount + gaaCount + dpwhCount,
      };
    });
  }, [national, dpwhProjects, selectedYear]);

  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filterByBrgy = (text: string) =>
      selectedBarangay === 'all' || matchesBarangay(text, selectedBarangay);
    const filterBySearch = (text: string) => !q || text.toLowerCase().includes(q);

    const hgab = (
      selectedYear === 'all' || selectedYear === '2027'
        ? (national?.hgab2027Projects || []).filter(
            (p) => filterByBrgy(p.title) && filterBySearch(`${p.title} ${p.program || ''}`)
          )
        : []
    )
      .slice()
      .sort((a, b) => (b.housePhp ?? b.nepPhp ?? 0) - (a.housePhp ?? a.nepPhp ?? 0));

    const gaa = (national?.gaaProjects || [])
      .filter(
        (g) =>
          (selectedYear === 'all' || getGaaYearAmount(g, selectedYear) > 0) &&
          filterByBrgy(g.name) &&
          filterBySearch(`${g.name} ${g.department}`)
      )
      .slice()
      .sort((a, b) => {
        const yrDiff = getGaaLatestYear(b) - getGaaLatestYear(a);
        if (yrDiff !== 0) return yrDiff;
        const amtA =
          selectedYear !== 'all'
            ? getGaaYearAmount(a, selectedYear)
            : getGaaYearAmount(a, String(getGaaLatestYear(a)));
        const amtB =
          selectedYear !== 'all'
            ? getGaaYearAmount(b, selectedYear)
            : getGaaYearAmount(b, String(getGaaLatestYear(b)));
        return amtB - amtA;
      });

    const dpwh = dpwhProjects
      .filter(
        (d) =>
          (selectedYear === 'all' || extractYear(d.projectDate) === selectedYear) &&
          filterByBrgy(`${d.barangay} ${d.name}`) &&
          filterBySearch(`${d.name} ${d.barangay} ${d.category}`)
      )
      .slice()
      .sort((a, b) => {
        const yrDiff =
          Number(extractYear(b.projectDate) || 0) - Number(extractYear(a.projectDate) || 0);
        if (yrDiff !== 0) return yrDiff;
        const ntpDiff = (b.ntpDate || '').localeCompare(a.ntpDate || '');
        if (ntpDiff !== 0) return ntpDiff;
        return b.id.localeCompare(a.id);
      });

    const gaaTotal = gaa.reduce((sum, g) => {
      if (selectedYear !== 'all') {
        return sum + getGaaYearAmount(g, selectedYear);
      }
      if (g.years && Object.keys(g.years).length > 0) {
        return sum + Object.values(g.years).reduce((s, v) => s + (Number(v) || 0), 0);
      }
      return sum + (g.fy2024Php || 0) + (g.fy2025Php || 0) + (g.fy2026Php || 0);
    }, 0);
    const hgabTotal = hgab.reduce((sum, p) => sum + (p.housePhp || p.nepPhp || 0), 0);

    type CombinedTrackerItem =
      | { kind: 'hgab'; sortYear: number; sortDate: string; sortAmount: number; item: HgabProject }
      | { kind: 'gaa'; sortYear: number; sortDate: string; sortAmount: number; item: GaaProject }
      | { kind: 'dpwh'; sortYear: number; sortDate: string; sortAmount: number; item: InfrastructureProject };

    const combined: CombinedTrackerItem[] = [
      ...hgab.map((item) => ({
        kind: 'hgab' as const,
        sortYear: 2027,
        sortDate: '',
        sortAmount: item.housePhp ?? item.nepPhp ?? 0,
        item,
      })),
      ...gaa.map((item) => {
        const yr = selectedYear !== 'all' ? Number(selectedYear) : getGaaLatestYear(item);
        return {
          kind: 'gaa' as const,
          sortYear: yr,
          sortDate: '',
          sortAmount: getGaaYearAmount(item, String(yr)),
          item,
        };
      }),
      ...dpwh.map((item) => ({
        kind: 'dpwh' as const,
        sortYear: Number(extractYear(item.projectDate) || 0),
        sortDate: item.ntpDate || '',
        sortAmount: item.contractCost ?? item.abcAmount ?? item.gaaAllocation ?? 0,
        item,
      })),
    ].sort((a, b) => {
      if (b.sortYear !== a.sortYear) return b.sortYear - a.sortYear;
      if (b.sortDate !== a.sortDate) return b.sortDate.localeCompare(a.sortDate);
      return b.sortAmount - a.sortAmount;
    });

    return {
      combined,
      totalRecords: combined.length,
      gaaTotal,
      hgabTotal,
    };
  }, [national, dpwhProjects, selectedBarangay, selectedYear, searchQuery]);

  return (
    <section id="barangay-tracker" className="py-12 max-md:py-8 bg-white">
      <Container>
        <div className="mb-6">
          <Flag variant="navy" className="mb-3">
            <i className="bi bi-geo-alt-fill" aria-hidden="true" />
            <span>{t('tracker-badge')}</span>
          </Flag>
          <SectionHeader label={t('tracker-title')} meta={t('tracker-desc')} className="mb-0" />
        </div>

        {/* Filter Controls */}
        <div className="border border-ed-ink bg-ed-paper-2 p-5 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
            <div>
              <label
                htmlFor="tracker-barangay-select"
                className="block font-mono-ed text-[11px] font-medium uppercase tracking-[0.12em] text-ed-ink-2 mb-1.5"
              >
                {t('tracker-filter-brgy')}
              </label>
              <select
                id="tracker-barangay-select"
                value={selectedBarangay}
                onChange={(e) => setSelectedBarangay(e.target.value)}
                className="w-full border border-ed-ink bg-white px-3.5 py-2 text-sm font-medium text-ed-ink focus:border-ed-navy focus:outline-none"
              >
                <option value="all">{t('tracker-all-brgy')}</option>
                {barangayCounts.map((b) => (
                  <option key={b.psgcCode} value={b.name}>
                    Brgy. {b.name} ({b.total} {b.total === 1 ? 'record' : 'records'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tracker-fy-select"
                className="block font-mono-ed text-[11px] font-medium uppercase tracking-[0.12em] text-ed-ink-2 mb-1.5"
              >
                Fiscal Year
              </label>
              <select
                id="tracker-fy-select"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full border border-ed-ink bg-white px-3.5 py-2 text-sm font-medium text-ed-ink focus:border-ed-navy focus:outline-none"
              >
                <option value="all">All Fiscal Years</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr === '2027' ? 'FY 2027 (Proposed)' : `FY ${yr}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tracker-search-input"
                className="block font-mono-ed text-[11px] font-medium uppercase tracking-[0.12em] text-ed-ink-2 mb-1.5"
              >
                {t('tracker-search-label')}
              </label>
              <input
                id="tracker-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('tracker-search-placeholder')}
                className="w-full border border-ed-ink bg-white px-3.5 py-2 text-sm text-ed-ink focus:border-ed-navy focus:outline-none"
              />
            </div>
          </div>

          {/* Summary KPIs for active selection */}
          <div className="grid grid-cols-1 sm:grid-cols-3 border border-ed-rule divide-y sm:divide-y-0 sm:divide-x divide-ed-rule bg-white">
            <div className="p-4">
              <Eyebrow tone="navy">{t('tracker-kpi-records')}</Eyebrow>
              <div className="font-serif-ed text-2xl font-bold text-ed-navy tabular-nums mt-1">
                {filteredData.totalRecords}
              </div>
            </div>
            <div className="p-4">
              <Eyebrow>{t('tracker-kpi-gaa')}</Eyebrow>
              <div className="font-serif-ed text-2xl font-bold text-ed-ink tabular-nums mt-1">
                {formatPhp(filteredData.gaaTotal)}
              </div>
            </div>
            <div className="p-4">
              <Eyebrow tone="red">{t('tracker-kpi-hgab')}</Eyebrow>
              <div className="font-serif-ed text-2xl font-bold text-ed-red tabular-nums mt-1">
                {formatPhp(filteredData.hgabTotal)}
              </div>
            </div>
          </div>
        </div>

        {/* Combined Project List */}
        {filteredData.totalRecords === 0 ? (
          <div className="border border-ed-rule bg-white p-8 text-center text-sm text-ed-ink-2">
            {t('tracker-empty')}{' '}
            <button
              type="button"
              onClick={() => {
                setSelectedBarangay('all');
                setSelectedYear('all');
                setSearchQuery('');
              }}
              className="font-medium text-ed-navy bg-transparent border-0 p-0 cursor-pointer underline"
            >
              {t('tracker-empty-btn')}
            </button>
            .
          </div>
        ) : (
          <div className="border border-ed-ink divide-y divide-ed-rule bg-white">
            {filteredData.combined.map((entry) => {
              if (entry.kind === 'hgab') {
                const p = entry.item;
                return (
                  <article
                    key={`hgab-${p.id}`}
                    className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-ed-paper-2/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <Flag variant="red">
                          FY 2027 {p.dataset === 'fmr' ? 'FMR' : 'DPWH'}
                        </Flag>
                        <Flag variant="outline">{p.statusLabel}</Flag>
                      </div>
                      <h3 className="m-0 font-serif-ed text-base font-semibold text-ed-ink leading-snug">
                        {p.title}
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <span className="font-mono-ed text-sm sm:text-base font-semibold text-ed-ink tabular-nums">
                        {formatPhp(p.housePhp ?? p.nepPhp)}
                      </span>
                      {p.housePdfUrl && (
                        <a
                          href={p.housePdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 border border-ed-ink px-2.5 py-1 font-mono-ed text-[11px] font-medium uppercase tracking-[0.08em] text-ed-navy hover:bg-ed-paper-2 no-underline"
                        >
                          <i className="bi bi-file-earmark-pdf" aria-hidden="true" />
                          <span>PDF</span>
                        </a>
                      )}
                    </div>
                  </article>
                );
              }

              if (entry.kind === 'gaa') {
                const g = entry.item;
                const yearEntries =
                  g.years && Object.keys(g.years).length > 0
                    ? Object.entries(g.years)
                        .filter(([, amt]) => Number(amt) > 0)
                        .sort(([a], [b]) => Number(a) - Number(b))
                        .map(([yr, amt]) => `FY${yr.slice(-2)}: ${formatPhp(Number(amt))}`)
                    : [
                        g.fy2024Php > 0 ? `FY24: ${formatPhp(g.fy2024Php)}` : null,
                        g.fy2025Php > 0 ? `FY25: ${formatPhp(g.fy2025Php)}` : null,
                        g.fy2026Php > 0 ? `FY26: ${formatPhp(g.fy2026Php)}` : null,
                      ].filter(Boolean);
                const years = yearEntries.join(' · ');
                const latestYr =
                  Object.entries(g.years || {})
                    .filter(([, amt]) => Number(amt) > 0)
                    .sort(([a], [b]) => Number(b) - Number(a))[0]?.[0] ||
                  (g.fy2026Php > 0 ? '2026' : g.fy2025Php > 0 ? '2025' : '2024');
                const gaaApiUrl = `https://budget.bettergov.ph/api/v1/gaa/search?q=Alcala%2C%20Pangasinan&year=${latestYr}&limit=100`;
                const matchedDpwh = findMatchingDpwh(g, dpwhProjects);
                return (
                  <article
                    key={`gaa-${g.famKey}`}
                    className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-ed-paper-2/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <Flag variant="navy">{t('tracker-gaa-badge')}</Flag>
                        {matchedDpwh && (
                          <Flag variant="outline">
                            {t('tracker-matched-dpwh')} {matchedDpwh.id}
                          </Flag>
                        )}
                      </div>
                      <h3 className="m-0 font-serif-ed text-base font-semibold text-ed-ink leading-snug">
                        {g.name}
                      </h3>
                      <p className="m-0 mt-1 text-xs text-ed-ink-3">{g.department}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <div className="font-mono-ed text-xs sm:text-sm font-semibold text-ed-navy tabular-nums">
                        {years}
                      </div>
                      {matchedDpwh ? (
                        <button
                          type="button"
                          onClick={() => openDpwhPopup(matchedDpwh.id)}
                          className="inline-flex items-center gap-1 border border-ed-ink bg-white px-2.5 py-1 font-mono-ed text-[11px] font-medium uppercase tracking-[0.08em] text-ed-navy hover:bg-ed-paper-2 cursor-pointer"
                        >
                          <i className="bi bi-window" aria-hidden="true" />
                          <span>DPWH ({matchedDpwh.id})</span>
                        </button>
                      ) : (
                        <a
                          href={gaaApiUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 border border-ed-rule-strong px-2.5 py-1 font-mono-ed text-[11px] text-ed-ink-2 no-underline hover:border-ed-ink hover:text-ed-navy"
                          title="Direct BetterGov GAA API JSON record used to populate this entry"
                        >
                          <i className="bi bi-filetype-json" aria-hidden="true" />
                          <span>GAA API Record</span>
                        </a>
                      )}
                    </div>
                  </article>
                );
              }

              const d = entry.item;
              return (
                <article
                  key={`dpwh-${d.id}`}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-ed-paper-2/60 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <Flag variant="outline">
                        DPWH {d.id} · {d.category}
                      </Flag>
                      <span className="font-mono-ed text-[11px] text-ed-ink-3">{d.barangay}</span>
                      {d.evidenceStatus && (
                        <Flag
                          variant={
                            d.evidenceStatus === 'Documentary discrepancy'
                              ? 'red'
                              : d.evidenceStatus === 'Corroborated implementation'
                                ? 'navy'
                                : 'outline'
                          }
                        >
                          {d.evidenceStatus}
                        </Flag>
                      )}
                    </div>
                    <h3 className="m-0 font-serif-ed text-base font-semibold text-ed-ink leading-snug">
                      {d.name}
                    </h3>
                    <p className="m-0 mt-1 text-xs text-ed-ink-3">
                      {d.contractor} · {d.statusLabel}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <span className="font-mono-ed text-xs font-medium text-ed-ink-2">
                      {d.projectDate}
                    </span>
                    <button
                      type="button"
                      onClick={() => openDpwhPopup(d.id)}
                      className="inline-flex items-center gap-1 border border-ed-ink bg-white px-2.5 py-1 font-mono-ed text-[11px] font-medium uppercase tracking-[0.08em] text-ed-navy hover:bg-ed-paper-2 cursor-pointer"
                    >
                      <i className="bi bi-window" aria-hidden="true" />
                      <span>DPWH Record</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Container>
    </section>
  );
}
