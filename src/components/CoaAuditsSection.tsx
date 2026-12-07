import { useEffect, useMemo, useState } from 'react';
import Container from './v2/ui/Container';
import Eyebrow from './v2/ui/Eyebrow';
import Flag from './v2/ui/Flag';
import SectionHeader from './v2/ui/SectionHeader';

interface CoaOpinion {
  fiscalYear: number;
  auditOpinion: string;
  rawOpinion: string;
  sourceFile: string;
  sourcePage: number;
}

interface CoaFinding {
  fiscalYear: number;
  findingOrder: number;
  category: string;
  findingText: string;
  amountMentionedPhp: number | null;
  sourceFile: string;
  sourcePage: number;
}

interface CoaAuditsPayload {
  syncedAt: string;
  sourceDataset: string;
  opinions: CoaOpinion[];
  findings: CoaFinding[];
}

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function CoaAuditsSection() {
  const [data, setData] = useState<CoaAuditsPayload | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');

  useEffect(() => {
    let active = true;
    fetch('/data/coa-audits-alcala.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: CoaAuditsPayload | null) => {
        if (active && payload) setData(payload);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filteredFindings = useMemo(() => {
    if (!data) return [];
    if (selectedYear === 'all') return data.findings;
    return data.findings.filter((f) => f.fiscalYear === selectedYear);
  }, [data, selectedYear]);

  if (!data) return null;

  return (
    <section id="coa-audits" className="py-12 max-md:py-8 bg-white border-b border-ed-rule">
      <Container>
        <div className="mb-6">
          <Eyebrow tone="navy">Commission on Audit · bettergovph/coa-audits</Eyebrow>
          <SectionHeader
            label="COA Audit Opinions & Observations (FY 2017–2025)"
            meta="Municipality of Alcala, Pangasinan · Extracted from COA Region I Annual Audit Reports"
            className="mt-1.5 mb-0"
          />
        </div>

        {/* 9-Year Audit Opinion Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-px bg-ed-rule border border-ed-ink mb-6">
          {data.opinions.map((op) => {
            const active = selectedYear === op.fiscalYear;
            return (
              <button
                key={op.fiscalYear}
                type="button"
                onClick={() => setSelectedYear(active ? 'all' : op.fiscalYear)}
                className={`p-3 text-left transition-colors cursor-pointer border-0 ${
                  active ? 'bg-ed-navy text-white' : 'bg-white hover:bg-ed-paper-2 text-ed-ink'
                }`}
              >
                <div
                  className={`font-mono-ed text-[11px] font-medium ${
                    active ? 'text-white/80' : 'text-ed-ink-3'
                  }`}
                >
                  FY {op.fiscalYear}
                </div>
                <div
                  className={`font-serif-ed text-sm font-semibold mt-0.5 ${
                    active ? 'text-white' : 'text-ed-ink'
                  }`}
                >
                  {op.auditOpinion}
                </div>
                <div
                  className={`font-mono-ed text-[10px] mt-1 truncate ${
                    active ? 'text-white/75' : 'text-ed-ink-3'
                  }`}
                >
                  p. {op.sourcePage}
                </div>
              </button>
            );
          })}
        </div>

        {/* Filter Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
          <span className="font-mono-ed uppercase tracking-[0.1em] text-ed-ink-2">
            {selectedYear === 'all'
              ? `All Audit Observations (${filteredFindings.length})`
              : `FY ${selectedYear} Audit Observations (${filteredFindings.length})`}
          </span>
          {selectedYear !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedYear('all')}
              className="border border-ed-ink bg-white px-3 py-1 font-mono-ed text-[11px] uppercase tracking-[0.08em] text-ed-navy hover:bg-ed-paper-2 cursor-pointer"
            >
              Show All Years
            </button>
          )}
        </div>

        {/* Findings List */}
        <div className="border border-ed-ink divide-y divide-ed-rule bg-white">
          {filteredFindings.map((f) => (
            <article
              key={`${f.fiscalYear}-${f.findingOrder}`}
              className="p-4 sm:p-5 hover:bg-ed-paper-2/60 transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Flag variant="navy">FY {f.fiscalYear}</Flag>
                  <Flag variant="outline">{f.category}</Flag>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {f.amountMentionedPhp != null && f.amountMentionedPhp > 0 && (
                    <span className="font-mono-ed text-xs font-semibold text-ed-red tabular-nums">
                      {formatPeso(f.amountMentionedPhp)}
                    </span>
                  )}
                  <span className="font-mono-ed text-[11px] text-ed-ink-3">
                    {f.sourceFile} · p. {f.sourcePage}
                  </span>
                </div>
              </div>
              <p className="m-0 text-sm text-ed-ink-2 leading-relaxed">{f.findingText}</p>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}
