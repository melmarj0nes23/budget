import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Container from './v2/ui/Container';
import Eyebrow from './v2/ui/Eyebrow';
import Flag from './v2/ui/Flag';
import Notice from './v2/ui/Notice';
import SectionHeader from './v2/ui/SectionHeader';

interface PhilgepsRecord {
  procuringEntity: string;
  procurementMode: string | null;
  approvedBudget: number | null;
  bidStatus: string | null;
  awardee: string | null;
  awardRefNo: string | null;
  contractAmount: number | null;
}

interface CoaPayload {
  opinions: Array<{ fiscalYear: number; auditOpinion: string }>;
  findings: Array<{ fiscalYear: number; category: string; amountMentionedPhp: number | null }>;
}

function formatCompactPhp(amount: number): string {
  if (amount >= 1_000_000_000) return `₱${(amount / 1_000_000_000).toFixed(2)}B`;
  if (amount >= 1_000_000) return `₱${(amount / 1_000_000).toFixed(2)}M`;
  return `₱${amount.toLocaleString('en-PH')}`;
}

export default function BudgetObservationsSection({
  dpwhDiscrepancyCount,
  dpwhPartialCount,
  dpwhTotalCount,
  unmatchedGaaSum,
}: {
  dpwhDiscrepancyCount: number;
  dpwhPartialCount: number;
  dpwhTotalCount: number;
  unmatchedGaaSum: number;
}) {
  const navigate = useNavigate();
  const [philgeps, setPhilgeps] = useState<PhilgepsRecord[] | null>(null);
  const [coa, setCoa] = useState<CoaPayload | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/data/philgeps-alcala.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.records)) setPhilgeps(data.records);
      })
      .catch(() => {});

    fetch('/data/coa-audits-alcala.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.opinions && data?.findings) setCoa(data);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const philgepsStats = useMemo(() => {
    if (!philgeps) {
      return {
        total: 2502,
        closedNoAward: 2219,
        closedPct: '88.7',
        closedOver50k: 913,
        closedPublicBidding: 91,
        muniAwardRate: '12.9',
        waterAwardRate: '77.5',
        awardedCount: 279,
        totalAwardedPhp: 510_076_479.14,
        topTwoPct: '66.0',
        topTwoPhp: 336_768_119.49,
      };
    }

    let closedNoAward = 0;
    let closedOver50k = 0;
    let closedPublicBidding = 0;
    let muniTotal = 0;
    let muniAwarded = 0;
    let waterTotal = 0;
    let waterAwarded = 0;
    let awardedCount = 0;
    let totalAwardedPhp = 0;
    const byAwardee = new Map<string, number>();

    for (const r of philgeps) {
      const isAwarded = Boolean(r.awardee || r.awardRefNo);
      const isMuni = r.procuringEntity === 'MUNICIPALITY OF ALCALA, PANGASINAN';
      const isWater = r.procuringEntity === 'ALCALA WATER DISTRICT';
      if (isMuni) {
        muniTotal += 1;
        if (isAwarded) muniAwarded += 1;
      }
      if (isWater) {
        waterTotal += 1;
        if (isAwarded) waterAwarded += 1;
      }
      if (isAwarded) {
        awardedCount += 1;
        const amt = Number(r.contractAmount) || 0;
        totalAwardedPhp += amt;
        if (r.awardee && amt > 0) {
          byAwardee.set(r.awardee, (byAwardee.get(r.awardee) || 0) + amt);
        }
      } else if (r.bidStatus === 'Closed') {
        closedNoAward += 1;
        if ((r.approvedBudget || 0) > 50_000) closedOver50k += 1;
        if ((r.procurementMode || '').toLowerCase().includes('public bidding')) {
          closedPublicBidding += 1;
        }
      }
    }

    const topTwoPhp = Array.from(byAwardee.values())
      .sort((a, b) => b - a)
      .slice(0, 2)
      .reduce((s, v) => s + v, 0);

    return {
      total: philgeps.length,
      closedNoAward,
      closedPct: philgeps.length > 0 ? ((closedNoAward / philgeps.length) * 100).toFixed(1) : '0.0',
      closedOver50k,
      closedPublicBidding,
      muniAwardRate: muniTotal > 0 ? ((muniAwarded / muniTotal) * 100).toFixed(1) : '0.0',
      waterAwardRate: waterTotal > 0 ? ((waterAwarded / waterTotal) * 100).toFixed(1) : '0.0',
      awardedCount,
      totalAwardedPhp,
      topTwoPct: totalAwardedPhp > 0 ? ((topTwoPhp / totalAwardedPhp) * 100).toFixed(1) : '0.0',
      topTwoPhp,
    };
  }, [philgeps]);

  const observations = [
    {
      id: 'philgeps-unclosed',
      category: 'Procurement Disclosure Gap',
      severity: 'red' as const,
      severityLabel: 'Compliance Gap',
      source: 'PhilGEPS v2 (2021–2025)',
      headline: `${philgepsStats.closedNoAward.toLocaleString()} of ${philgepsStats.total.toLocaleString()} notices (${philgepsStats.closedPct}%) closed without a linked Award Notice`,
      metric: `${philgepsStats.closedPublicBidding} Public Biddings · ${philgepsStats.closedOver50k} > ₱50K`,
      summary:
        'Under RA 9184 IRR (Sec. 37.1.6 & Sec. 54.3), Notices of Award for Public Bidding and alternative procurement above ₱50,000 must be posted on PhilGEPS. Live spot-checks on notices.philgeps.gov.ph confirm major 2025 public biddings remain in "Closed" status without an award notice.',
      contextNote:
        `Context: Alcala Water District posted awards for ${philgepsStats.waterAwardRate}% of its notices, compared to ${philgepsStats.muniAwardRate}% for the Municipality of Alcala and 0% across barangay notices. A "Closed" status can also reflect a failed bidding rather than an unposted award.`,
      route: '/procurement',
      cta: 'Inspect PhilGEPS Records',
    },
    {
      id: 'philgeps-concentration',
      category: 'Supplier Concentration',
      severity: 'outline' as const,
      severityLabel: 'Worth Monitoring',
      source: 'PhilGEPS v2 (2021–2025)',
      headline: `Top 2 awardees account for ${philgepsStats.topTwoPct}% (${formatCompactPhp(philgepsStats.topTwoPhp)}) of posted award value`,
      metric: `${philgepsStats.awardedCount} Posted Awards (${formatCompactPhp(philgepsStats.totalAwardedPhp)})`,
      summary:
        'Among the 279 notices with posted awards, ARN Builders, Inc. accounts for 1 contract (₱189.73M) and Villar General Construction & Supplies accounts for 78 contracts (₱147.04M).',
      contextNote:
        'Context: High concentration can reflect legitimate specialization or limited local bidders for specialized civil works, but warrants routine comparison against competitive bidding participation and COA post-audit reviews.',
      route: '/procurement',
      cta: 'Filter by Awardee',
    },
    {
      id: 'coa-qualified',
      category: 'Audit & Financial Controls',
      severity: 'red' as const,
      severityLabel: 'Recurring Finding',
      source: `COA Region I (${coa ? coa.opinions.length : 9} Years)`,
      headline: `${coa ? coa.opinions.length : 9} consecutive Qualified COA audit opinions (FY 2017–2025)`,
      metric: `${coa ? coa.findings.length : 18} Documented Observations`,
      summary:
        'COA repeatedly flagged Property, Plant & Equipment (PPE) and inventory accounting gaps—including ₱15.29M in donated properties still on LGU books, a ₱9.90M accumulated depreciation lapsing discrepancy, ₱7.49M OMOE misclassification, and ₱729.21K unexpended LDRRMF not transferred to the Special Trust Fund in FY 2025.',
      contextNote:
        'Context: A Qualified Opinion means financial statements are fairly presented except for specific unverified or misclassified accounts. Positively, COA Executive Summaries (CY 2022–2025) report ₱0.00 in ending suspensions and disallowances.',
      route: '/coa-audits',
      cta: 'Review All COA Findings',
    },
    {
      id: 'hgab-insertions',
      category: 'National Budget Variance',
      severity: 'navy' as const,
      severityLabel: 'Legislative Change',
      source: 'FY 2027 NEP vs. HGAB',
      headline: 'FY 2027 House Bill adds +₱69.50M (+70.6%) above the Executive NEP',
      metric: '2 House-Only Lines (₱62.00M) · 1 Unconfirmed (₱7.50M)',
      summary:
        'The House version (HGAB) increases Alcala infrastructure lines from ₱98.50M (NEP) to ₱168.00M, driven by two House-only items: ₱55.00M for Pindangan–Poblacion road works and ₱7.00M for a Brgy. Macayo Multi-Purpose Building.',
      contextNote:
        'Context: BetterGov notes that NEP-to-House differences are provisional legislative changes and do not by themselves establish irregularity. Figures remain subject to Senate review and final GAA enactment.',
      route: '/transparency',
      cta: 'Inspect FY 2027 Diff',
    },
    {
      id: 'dpwh-reconciliation',
      category: 'Cross-Source Matching',
      severity: 'outline' as const,
      severityLabel: 'Documentary Gap',
      source: 'DPWH & GAA (2022–2026)',
      headline: `${dpwhDiscrepancyCount} DPWH documentary discrepancies & ${formatCompactPhp(unmatchedGaaSum)} in GAA lines awaiting contract match`,
      metric: `${dpwhPartialCount} of ${dpwhTotalCount} DPWH Contracts Partially Corroborated`,
      summary:
        'Several multi-year GAA appropriations in Alcala cannot yet be paired 1-to-1 with published DPWH contract awards or PhilGEPS notices due to multi-LGU bundling, title variations, or unindexed contract IDs.',
      contextNote:
        'Context: "Documentary discrepancy" indicates a title, bundling, or record-matching difference across separate government databases—not irregularity or missing funds.',
      route: '/contracts',
      cta: 'View DPWH Contracts',
    },
    {
      id: 'aip-unpublished',
      category: 'Proactive Disclosure',
      severity: 'outline' as const,
      severityLabel: 'Pending LGU Release',
      source: 'Full Disclosure Policy (FDP)',
      headline: 'Full line-item Annual Investment Program (AIP) schedule not yet published online',
      metric: '20% Development Fund Line-Items',
      summary:
        'While aggregate approved municipal budgets (FY 2022–2026) and BLGF eSRE actuals are verified, the granular line-by-line AIP schedule showing individual 20% Development Fund projects is not yet publicly hosted online.',
      contextNote:
        'Context: Publishing the full Annual Investment Program online would allow citizens to trace local municipal projects alongside national GAA and DPWH contracts.',
      route: '/budgetdocs',
      cta: 'View Document Registry',
    },
  ];

  return (
    <section id="budget-observations" className="py-12 max-md:py-8 bg-white">
      <Container>
        <div className="mb-6">
          <Eyebrow tone="navy">Independent Public-Record Review</Eyebrow>
          <SectionHeader
            label="Budget Observations & Documentary Notes"
            meta="Cross-source patterns across COA, PhilGEPS, DPWH, and GAA/NEP records for Alcala, Pangasinan"
            className="mt-1.5 mb-0"
          />
        </div>

        <Notice
          tag="Methodology & Non-Allegation Notice"
          title="Public-record observations do not establish wrongdoing"
          className="mb-8"
        >
          These observations summarize measurable gaps, variances, and audit notes found across
          published government datasets (COA, PhilGEPS, DBM/NEP, House Bill, and DPWH). A
          documentary gap, closed notice, or qualified audit opinion highlights areas for public
          follow-up and <strong>does not establish irregularity or wrongdoing</strong> by any office
          or official.
        </Notice>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-ed-rule border border-ed-ink">
          {observations.map((obs) => (
            <article
              key={obs.id}
              className="bg-white p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <Eyebrow tone={obs.severity === 'red' ? 'red' : 'navy'}>
                    {obs.category}
                  </Eyebrow>
                  <div className="flex items-center gap-1.5">
                    <Flag variant={obs.severity}>{obs.severityLabel}</Flag>
                  </div>
                </div>

                <h3 className="font-serif-ed text-[19px] font-semibold text-ed-ink leading-snug mb-2">
                  {obs.headline}
                </h3>

                <div className="inline-block border border-ed-rule bg-ed-paper-2 px-2.5 py-1 font-mono-ed text-[11px] font-medium text-ed-ink-2 mb-3">
                  {obs.source} · {obs.metric}
                </div>

                <p className="text-sm text-ed-ink-2 leading-relaxed mb-3">
                  {obs.summary}
                </p>

                <p className="border-l-2 border-ed-rule-strong pl-3 text-xs text-ed-ink-3 leading-relaxed mb-0">
                  {obs.contextNote}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-ed-rule">
                <button
                  type="button"
                  onClick={() => navigate(obs.route)}
                  className="font-mono-ed text-[11px] font-medium uppercase tracking-[0.12em] text-ed-navy hover:underline bg-transparent border-0 p-0 cursor-pointer"
                >
                  {obs.cta} →
                </button>
              </div>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}
