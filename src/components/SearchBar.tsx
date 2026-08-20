import { useEffect, useRef, useState } from 'react';
import type { Building } from '../types';
import { searchIn } from '../data';

interface SearchBarProps {
  buildings: Building[];
  /** Optional custom search (e.g. national DK cache). Defaults to searchIn(buildings). */
  searchFn?: (query: string) => Building[];
  placeholder: string;
  ariaLabel: string;
  onPick: (building: Building) => void;
}

const MAX_RESULTS = 8;

/**
 * Recherche d'adresse dans l'en-tete, sur les batiments de la region active.
 * Insensible a la casse et aux accents, 8 resultats maximum.
 */
export default function SearchBar({
  buildings,
  searchFn,
  placeholder,
  ariaLabel,
  onPick,
}: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Building[]>([]);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const found = (searchFn ? searchFn(query) : searchIn(buildings, query)).slice(0, MAX_RESULTS);
    setResults(found);
    setOpen(query.trim().length > 0 && found.length > 0);
  }, [buildings, query, searchFn]);

  useEffect(() => {
    function onDocClick(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  function pick(building: Building) {
    setQuery(`${building.address}, ${building.city}`);
    setOpen(false);
    onPick(building);
  }

  return (
    <div className="app-header__search search-bar" ref={rootRef}>
      <input
        type="search"
        value={query}
        placeholder={placeholder}
        aria-label={ariaLabel}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => {
          if (results.length > 0 && query.trim().length > 0) setOpen(true);
        }}
      />
      {open && (
        <ul className="search-bar__results" role="listbox">
          {results.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                role="option"
                aria-selected="false"
                className="search-bar__result"
                onClick={() => pick(b)}
              >
                <span className={`dpe-badge dpe-badge--sm dpe-${b.certificate.label.toLowerCase()}`}>
                  {b.certificate.label}
                </span>
                <span className="search-bar__text">
                  <span className="search-bar__address">{b.address}</span>
                  <span className="search-bar__city">
                    {b.postcode} {b.city}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
