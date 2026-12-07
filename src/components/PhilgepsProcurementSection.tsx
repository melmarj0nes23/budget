import { useEffect, useMemo, useState } from 'react';
import Container from './v2/ui/Container';
import Eyebrow from './v2/ui/Eyebrow';
import Flag from './v2/ui/Flag';
import SectionHeader from './v2/ui/SectionHeader';

interface PhilgepsRecord {
  bidRefNo: string;
  awardRefNo: string | null;
  procuringEntity: string;
  title: string;
  classification: string | null;
  procurementMode: string | null;
  fundingSource: string | null;
  approvedBudget: number | null;
  bidStatus: string | null;
  bidPublishedDate: string | null;
  awardee: string | null;
  contractAmount: number | null;
  contractNo: string | null;
  awardDate: string | null;
  awardStatus: string | null;
}

interface PhilgepsPayload {
  syncedAt: string;
  sourceDataset: string;
  municipality: string;
  totalRecords: number;
  records: PhilgepsRecord[];
}

const PAGE_SIZE = 25;

function formatPeso(amount: number | null | undefined): string {
  if (typeof amount !== 'number' || Number.isNaN(amount) || amount <= 0) return '—';
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getRecordYear(r: PhilgepsRecord): string {
  const dateStr = r.awardDate || r.bidPublishedDate || '';
  return dateStr.slice(0, 4);
}

export default function PhilgepsProcurementSection() {
  const [data, setData] = useState<PhilgepsPayload | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'awarded' | 'active' | 'closed'>('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    fetch('/data/philgeps-alcala.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: PhilgepsPayload | null) => {
        if (active && payload) setData(payload);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const entities = useMemo(() => {
    if (!data) return [];
    const counts = new Map<string, number>();
    for (const r of data.records) {
      counts.set(r.procuringEntity, (counts.get(r.procuringEntity) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [data]);

  const years = useMemo(() => {
    if (!data) return [];
    const set = new Set<string>();
    for (const r of data.records) {
      const y = getRecordYear(r);
      if (/^\d{4}$/.test(y)) set.add(y);
    }
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [data]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.records.filter((r) => {
      if (entityFilter !== 'all' && r.procuringEntity !== entityFilter) return false;
      if (yearFilter !== 'all' && getRecordYear(r) !== yearFilter) return false;
      if (statusFilter === 'awarded' && !r.awardee && !r.awardRefNo) return false;
      if (statusFilter === 'active' && (r.bidStatus || '').toLowerCase() !== 'active') return false;
      if (statusFilter === 'closed' && (r.bidStatus || '').toLowerCase() !== 'closed') return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.bidRefNo.toLowerCase().includes(q) ||
        (r.awardRefNo || '').toLowerCase().includes(q) ||
        (r.awardee || '').toLowerCase().includes(q) ||
        (r.contractNo || '').toLowerCase().includes(q) ||
        r.procuringEntity.toLowerCase().includes(q)
      );
    });
  }, [data, searchQuery, entityFilter, statusFilter, yearFilter]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, entityFilter, statusFilter, yearFilter]);

  const stats = useMemo(() => {
    let awardedCount = 0;
    let totalAwarded = 0;
    for (const r of filtered) {
      if (r.awardee || r.awardRefNo || (r.contractAmount && r.contractAmount > 0)) {
        awardedCount += 1;
        totalAwarded += r.contractAmount || 0;
      }
    }
    return { awardedCount, totalAwarded };
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const exportCsv = () => {
    const rows = [
      [
        'Bid Ref No',
        'Award Ref No',
        'Procuring Entity',
        'Title',
        'Classification',
        'Procurement Mode',
        'Approved Budget (PHP)',
        'Bid Published Date',
        'Bid Status',
        'Awardee',
        'Contract Amount (PHP)',
        'Award Date',
      ],
      ...filtered.map((r) => [
        r.bidRefNo,
        r.awardRefNo || '',
        r.procuringEntity,
        r.title,
        r.classification || '',
        r.procurementMode || '',
        r.approvedBudget != null ? String(r.approvedBudget) : '',
        r.bidPublishedDate || '',
        r.bidStatus || '',
        r.awardee || '',
        r.contractAmount != null ? String(r.contractAmount) : '',
        r.awardDate || '',
      ]),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `betteralcala-philgeps-${yearFilter}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!data) return null;

  return (
    <section id="philgeps-procurement" className="py-12 max-md:py-8 bg-ed-paper-2 border-b border-ed-rule">
      <Container>
        <div className="mb-6">
          <Eyebrow tone="navy">PhilGEPS Open Data · bettergovph/philgeps-v2</Eyebrow>
          <SectionHeader
            label="Municipal & Barangay PhilGEPS Procurement (2021–2025)"
            meta={`${data.totalRecords.toLocaleString()} bid notices & contract awards · Alcala, Pangasinan`}
            className="mt-1.5 mb-0"
          />
        </div>

        {/* 3-Column KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 border border-ed-ink divide-y sm:divide-y-0 sm:divide-x divide-ed-rule bg-white mb-6">
          <div className="p-4">
            <Eyebrow tone="navy">Matching Notices / Awards</Eyebrow>
            <div className="font-serif-ed text-2xl font-bold text-ed-navy tabular-nums mt-1">
              {filtered.length.toLocaleString()}
            </div>
          </div>
          <div className="p-4">
            <Eyebrow>Awarded Contracts</Eyebrow>
            <div className="font-serif-ed text-2xl font-bold text-ed-ink tabular-nums mt-1">
              {stats.awardedCount.toLocaleString()}
            </div>
          </div>
          <div className="p-4">
            <Eyebrow tone="red">Total Contracted Value</Eyebrow>
            <div className="font-serif-ed text-2xl font-bold text-ed-red tabular-nums mt-1">
              {formatPeso(stats.totalAwarded)}
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="border border-ed-ink bg-white p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, bid ref, awardee, or contract no..."
                aria-label="Search PhilGEPS procurement records"
                className="w-full border border-ed-ink bg-white px-3.5 py-2 text-sm text-ed-ink focus:border-ed-navy focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <select
                aria-label="Filter by Procuring Entity"
                value={entityFilter}
                onChange={(e) => setEntityFilter(e.target.value)}
                className="w-full border border-ed-ink bg-white px-3 py-2 text-xs sm:text-sm font-medium text-ed-ink focus:border-ed-navy focus:outline-none"
              >
                <option value="all">All Procuring Entities ({entities.length})</option>
                {entities.map((e) => (
                  <option key={e.name} value={e.name}>
                    {e.name} ({e.count})
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <select
                aria-label="Filter by Status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | 'awarded' | 'active' | 'closed')
                }
                className="w-full border border-ed-ink bg-white px-3 py-2 text-xs sm:text-sm font-medium text-ed-ink focus:border-ed-navy focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="awarded">Awarded Only</option>
                <option value="active">Active Notices</option>
                <option value="closed">Closed Notices</option>
              </select>
            </div>
            <div className="md:col-span-2 flex gap-2">
              <select
                aria-label="Filter by Year"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="flex-1 border border-ed-ink bg-white px-2.5 py-2 font-mono-ed text-xs font-medium text-ed-ink focus:border-ed-navy focus:outline-none"
              >
                <option value="all">All Years</option>
                {years.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={exportCsv}
                title="Export filtered rows to CSV"
                className="border border-ed-ink bg-ed-paper-2 hover:bg-white px-3 py-2 font-mono-ed text-[11px] uppercase tracking-[0.08em] text-ed-ink cursor-pointer shrink-0"
              >
                CSV
              </button>
            </div>
          </div>
        </div>

        {/* Table & Mobile Cards */}
        <div className="border border-ed-ink bg-white overflow-hidden">
          <div className="md:hidden divide-y divide-ed-rule">
            {pageRows.map((r) => (
              <article key={`${r.bidRefNo}-${r.awardRefNo || 'notice'}`} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="font-mono-ed text-[11px] text-ed-ink-3">
                    {r.awardDate || r.bidPublishedDate || '—'} · Ref #{r.bidRefNo}
                  </span>
                  <Flag variant={r.awardee ? 'navy' : 'outline'}>
                    {r.awardee ? 'Awarded' : r.bidStatus || 'Notice'}
                  </Flag>
                </div>
                <div className="font-mono-ed text-[10px] uppercase tracking-[0.1em] text-ed-navy mb-1">
                  {r.procuringEntity}
                </div>
                <h3 className="m-0 font-serif-ed text-sm font-semibold text-ed-ink leading-snug mb-2">
                  {r.title}
                </h3>
                <div className="flex flex-wrap justify-between gap-2 text-xs text-ed-ink-2">
                  <span>ABC: <strong className="font-mono-ed">{formatPeso(r.approvedBudget)}</strong></span>
                  {r.contractAmount && (
                    <span>Awarded: <strong className="font-mono-ed text-ed-navy">{formatPeso(r.contractAmount)}</strong></span>
                  )}
                </div>
                {r.awardee && (
                  <div className="mt-1.5 text-xs text-ed-ink-3">
                    Awardee: <strong className="text-ed-ink">{r.awardee}</strong>
                  </div>
                )}
              </article>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-ed-paper-2 border-b border-ed-ink font-mono-ed text-[11px] uppercase tracking-[0.1em] text-ed-ink-2">
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Date &amp; Ref</th>
                  <th className="py-3 px-4 font-medium">Procuring Entity &amp; Project Title</th>
                  <th className="py-3 px-4 font-medium text-right whitespace-nowrap">ABC</th>
                  <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Awarded</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ed-rule">
                {pageRows.map((r) => (
                  <tr
                    key={`${r.bidRefNo}-${r.awardRefNo || 'notice'}`}
                    className="hover:bg-ed-paper-2/60"
                  >
                    <td className="py-3 px-4 whitespace-nowrap align-top">
                      <div className="font-mono-ed text-xs font-medium text-ed-ink">
                        {r.awardDate || r.bidPublishedDate || '—'}
                      </div>
                      <div className="font-mono-ed text-[10px] text-ed-ink-3 mt-0.5">
                        Bid #{r.bidRefNo}
                      </div>
                    </td>
                    <td className="py-3 px-4 align-top">
                      <div className="font-mono-ed text-[10px] uppercase tracking-[0.1em] text-ed-navy mb-0.5">
                        {r.procuringEntity}
                        {r.classification ? ` · ${r.classification}` : ''}
                      </div>
                      <div className="font-medium text-ed-ink leading-snug">{r.title}</div>
                      {r.awardee && (
                        <div className="text-[11px] text-ed-ink-2 mt-1">
                          Awardee: <strong className="text-ed-ink">{r.awardee}</strong>
                          {r.contractNo ? ` (${r.contractNo})` : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-ed tabular-nums whitespace-nowrap align-top text-ed-ink-2">
                      {formatPeso(r.approvedBudget)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-ed tabular-nums font-semibold whitespace-nowrap align-top text-ed-ink">
                      {formatPeso(r.contractAmount)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap align-top">
                      <Flag variant={r.awardee ? 'navy' : 'outline'}>
                        {r.awardee ? 'Awarded' : r.bidStatus || 'Notice'}
                      </Flag>
                    </td>
                  </tr>
                ))}
                {pageRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-ed-ink-3">
                      No PhilGEPS records match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Bar */}
          <div className="bg-ed-paper-2 border-t border-ed-ink px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono-ed text-ed-ink-2 tabular-nums">
              Page {page} of {totalPages} · Showing {pageRows.length} of {filtered.length.toLocaleString()} records
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="border border-ed-ink bg-white px-3 py-1 font-mono-ed text-[11px] uppercase tracking-[0.08em] text-ed-ink hover:bg-ed-paper-3 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                ← Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="border border-ed-ink bg-white px-3 py-1 font-mono-ed text-[11px] uppercase tracking-[0.08em] text-ed-ink hover:bg-ed-paper-3 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Next →
              </button>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
