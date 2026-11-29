import { useEffect } from 'react';
import { XIcon } from 'lucide-react';
import { InfrastructureProject } from '../types/civic';
import Eyebrow from './v2/ui/Eyebrow';
import Flag from './v2/ui/Flag';
import { VerificationBadge } from './VerificationBadge';

function formatPeso(amount: number | undefined): string {
  if (typeof amount !== 'number' || Number.isNaN(amount) || amount <= 0) return 'N/A';
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

interface DpwhContractModalProps {
  project: InfrastructureProject | null;
  onClose: () => void;
}

export default function DpwhContractModal({ project, onClose }: DpwhContractModalProps) {
  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  const transparencyUrl = `https://transparency.dpwh.gov.ph/?project=${encodeURIComponent(project.id)}`;
  const hasPdf = Boolean(project.documentUrl && project.documentUrl.toLowerCase().endsWith('.pdf'));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ed-ink/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dpwh-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto border-2 border-ed-ink bg-white font-sans-ed text-ed-ink"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-ed-paper-2 border-b border-ed-ink p-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <Eyebrow tone="navy">Contract ID · {project.id}</Eyebrow>
              {project.evidenceStatus && (
                <Flag
                  variant={
                    project.evidenceStatus === 'Documentary discrepancy'
                      ? 'red'
                      : project.evidenceStatus === 'Corroborated implementation'
                        ? 'navy'
                        : 'outline'
                  }
                >
                  {project.evidenceStatus}
                </Flag>
              )}
              <VerificationBadge status={project.citation.verificationStatus} />
            </div>
            <h2
              id="dpwh-modal-title"
              className="m-0 font-serif-ed text-xl font-bold leading-snug text-ed-ink"
            >
              {project.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close contract modal"
            className="shrink-0 inline-flex h-9 w-9 items-center justify-center border border-ed-ink bg-white text-ed-ink hover:bg-ed-paper-2 cursor-pointer"
          >
            <XIcon size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* Financial Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 border border-ed-ink divide-y sm:divide-y-0 sm:divide-x divide-ed-rule bg-white">
            <div className="p-3.5">
              <Eyebrow>GAA Appropriation</Eyebrow>
              <div className="font-mono-ed text-sm font-semibold text-ed-ink tabular-nums mt-1">
                {formatPeso(project.gaaAllocation)}
              </div>
            </div>
            <div className="p-3.5">
              <Eyebrow>Approved Budget (ABC)</Eyebrow>
              <div className="font-mono-ed text-sm font-semibold text-ed-ink tabular-nums mt-1">
                {formatPeso(project.abcAmount)}
              </div>
            </div>
            <div className="p-3.5">
              <Eyebrow tone="navy">Awarded Contract</Eyebrow>
              <div className="font-mono-ed text-sm font-semibold text-ed-navy tabular-nums mt-1">
                {formatPeso(project.contractCost)}
              </div>
            </div>
          </div>

          {/* Metadata Grid */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs text-ed-ink-2 m-0">
            <div>
              <dt className="font-mono-ed text-[10px] uppercase tracking-[0.12em] text-ed-ink-3">
                Location / Barangay
              </dt>
              <dd className="m-0 mt-0.5 text-ed-ink font-medium">{project.location}</dd>
            </div>
            <div>
              <dt className="font-mono-ed text-[10px] uppercase tracking-[0.12em] text-ed-ink-3">
                Category
              </dt>
              <dd className="m-0 mt-0.5 text-ed-ink font-medium">{project.category}</dd>
            </div>
            <div>
              <dt className="font-mono-ed text-[10px] uppercase tracking-[0.12em] text-ed-ink-3">
                Contractor
              </dt>
              <dd className="m-0 mt-0.5 text-ed-ink font-medium">{project.contractor}</dd>
            </div>
            <div>
              <dt className="font-mono-ed text-[10px] uppercase tracking-[0.12em] text-ed-ink-3">
                Implementing Agency
              </dt>
              <dd className="m-0 mt-0.5 text-ed-ink">{project.implementingAgency}</dd>
            </div>
            <div>
              <dt className="font-mono-ed text-[10px] uppercase tracking-[0.12em] text-ed-ink-3">
                Funding Source
              </dt>
              <dd className="m-0 mt-0.5 text-ed-ink">{project.fundingSource}</dd>
            </div>
            <div>
              <dt className="font-mono-ed text-[10px] uppercase tracking-[0.12em] text-ed-ink-3">
                Status &amp; Cycle
              </dt>
              <dd className="m-0 mt-0.5 text-ed-ink">
                {project.statusLabel} · {project.projectDate}
              </dd>
            </div>
            {project.ntpDate && (
              <div>
                <dt className="font-mono-ed text-[10px] uppercase tracking-[0.12em] text-ed-ink-3">
                  Notice to Proceed / Start
                </dt>
                <dd className="m-0 mt-0.5 font-mono-ed text-ed-ink">{project.ntpDate}</dd>
              </div>
            )}
          </dl>

          {/* Source Citation */}
          <div className="border border-ed-rule bg-ed-paper-2 p-3.5 text-xs text-ed-ink-2">
            <div className="font-mono-ed text-[10px] uppercase tracking-[0.12em] text-ed-ink-3 mb-1">
              Verified Source Citation
            </div>
            <div className="font-medium text-ed-ink">{project.citation.sourceTitle}</div>
            <div className="mt-1 font-mono-ed text-[11px] text-ed-ink-3">
              {project.citation.issuingAgency} · Last verified {project.citation.lastVerified}
            </div>
            {project.citation.notes && (
              <p className="mt-1.5 mb-0 text-xs text-ed-ink-2">{project.citation.notes}</p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-ed-ink bg-ed-paper-2 px-5 py-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={transparencyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 border border-ed-navy bg-ed-navy px-4 py-2 font-mono-ed text-[11px] font-medium uppercase tracking-[0.1em] text-white hover:bg-ed-navy-2 no-underline"
            >
              <span>Open DPWH Transparency Portal</span>
              <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
            </a>
            {hasPdf && project.documentUrl && (
              <a
                href={project.documentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 border border-ed-ink bg-white px-4 py-2 font-mono-ed text-[11px] font-medium uppercase tracking-[0.1em] text-ed-ink hover:bg-ed-paper-3 no-underline"
              >
                <i className="bi bi-file-earmark-pdf" aria-hidden="true" />
                <span>Official DPWH PDF</span>
              </a>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="border border-ed-ink bg-white px-4 py-2 font-mono-ed text-[11px] font-medium uppercase tracking-[0.1em] text-ed-ink hover:bg-ed-paper-3 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
