import type { CoverCandidate } from '../types';

interface CoverCandidatePickerProps {
  candidates: CoverCandidate[];
  selectedUrl: string;
  onSelect: (candidate: CoverCandidate) => void;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}

export function CoverCandidatePicker({
  candidates,
  selectedUrl,
  onSelect,
  className = 'cover-candidates',
  disabled = false,
  ariaLabel = 'Portadas candidatas',
}: CoverCandidatePickerProps) {
  if (candidates.length === 0) return null;

  return (
    <div className={className} role="listbox" aria-label={ariaLabel}>
      {candidates.map((item) => {
        const selected = selectedUrl === item.coverUrl;
        return (
          <button
            key={item.coverUrl}
            type="button"
            role="option"
            aria-selected={selected}
            title={`${item.title} (${item.source})`}
            className={`cover-option ${selected ? 'cover-option--selected' : ''}`}
            disabled={disabled}
            onClick={() => onSelect(item)}
          >
            <img src={item.coverUrl} alt={item.title} loading="lazy" />
          </button>
        );
      })}
    </div>
  );
}
