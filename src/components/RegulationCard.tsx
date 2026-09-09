import type { RegulationItem } from '../types';
import type { RegionLanguage } from '../regions';

interface RegulationCardProps {
  item: RegulationItem;
  /** Langue d'affichage des libelles chrome (defaut francais). */
  lang?: RegionLanguage;
}

/** Carte compacte d'un texte reglementaire. */
export default function RegulationCard({ item, lang = 'fr' }: RegulationCardProps) {
  const count = item.obligations.length;
  const obligations =
    lang === 'ro'
      ? `${count} obligați${count === 1 ? 'e esențială' : 'i esențiale'}`
      : lang === 'en'
        ? `${count} key obligation${count > 1 ? 's' : ''}`
        : `${count} obligation${count > 1 ? 's' : ''} clé`;
  const sourceLabel =
    lang === 'ro' ? 'Sursă oficială' : lang === 'en' ? 'Official source' : 'Source officielle';
  return (
    <article className="card regulation-card">
      <h4 className="regulation-card__title">{item.title}</h4>
      <p className="regulation-card__summary">{item.summary}</p>
      <p className="regulation-card__meta">{obligations}</p>
      <a
        className="regulation-card__link"
        href={item.officialUrl}
        target="_blank"
        rel="noreferrer"
      >
        {sourceLabel}
      </a>
    </article>
  );
}
