import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchCSV } from '../lib/csv';
import type { PronounSet } from '../lib/tokens';

type Student = {
  name: string;
  email: string;
  pronouns: PronounSet;
  parentName?: string;
};

function normalize(rows: any[]): Student[] {
  const out: Student[] = [];

  function getField(row: any, candidates: string[]): string {
    const keys = Object.keys(row || {});
    for (const rawKey of keys) {
      const norm = rawKey.trim().toLowerCase();
      for (const cand of candidates) {
        if (norm === cand) {
          const val = (row as any)[rawKey];
          return typeof val === 'string' ? val.trim() : (val ?? '').toString().trim();
        }
      }
    }
    return '';
  }

  function genderToPronouns(g?: string): PronounSet {
    if (!g) return '';
    const v = g.trim().toLowerCase();
    if (!v) return '';
    if (['f', 'female', 'girl', 'she', 'her'].includes(v)) return 'she/her';
    if (['m', 'male', 'boy', 'he', 'him'].includes(v)) return 'he/him';
    return 'they/them';
  }

  for (const r of rows || []) {
    if (!r) continue;

    const first = getField(r, ['firstname', 'first_name', 'first name']);
    const last = getField(r, ['lastname', 'last_name', 'last name']);
    const fullFromSplit = [first, last].filter(Boolean).join(' ').trim();

    const nameField = getField(r, ['name']);
    const name = fullFromSplit || nameField;

    const email =
      getField(r, ['parentemail', 'parent_email', 'parent email']) ||
      getField(r, ['email']);

    const parentName =
      getField(r, ['parentname', 'parent_name', 'parent name']) || undefined;

    const pronounsField = getField(r, ['pronouns']);
    const genderField = getField(r, ['gender']);

    let pronouns: PronounSet = '';
    if (pronounsField) {
      const p = pronounsField.toLowerCase();
      if (p.includes('she')) pronouns = 'she/her';
      else if (p.includes('he')) pronouns = 'he/him';
      else if (p.includes('they')) pronouns = 'they/them';
    }
    if (!pronouns) {
      pronouns = genderToPronouns(genderField);
    }

    if (!name || !email) continue;

    out.push({
      name,
      email,
      pronouns,
      parentName,
    });
  }

  return out;
}

type Props = {
  value: string;
  onChange: (value: string) => void;
  onPronouns?: (p: PronounSet) => void;
  onParentName?: (name: string) => void;
  required?: boolean;
};

export default function StudentPicker({
  value,
  onChange,
  onPronouns,
  onParentName,
  required,
}: Props) {
  const [all, setAll] = useState<Student[]>([]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    (async () => {
      const url = process.env.NEXT_PUBLIC_CONTACTS_CSV_URL as string | undefined;
      const data = await fetchCSV<any>(url);
      setAll(normalize(data || []));
    })();
  }, []);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    function handleMouseDown(e: MouseEvent) {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 50);
    return all.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 50);
  }, [all, query]);

  function pick(s: Student) {
    onChange(s.name);
    if (onPronouns) onPronouns(s.pronouns);
    if (onParentName) onParentName(s.parentName || '');
    setQuery(s.name);
    setOpen(false);
  }

  return (
    <div className="relative" ref={rootRef}>
      <input
        className="input"
        placeholder="Type to search students…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        aria-required={required}
      />
      {open && (
        <div className="suggest-panel">
          {filtered.map((s) => (
            <div
              key={s.name + '|' + s.email}
              className="suggest-item"
              onMouseDown={(e) => {
                e.preventDefault();
                pick(s);
              }}
            >
              <div>{s.name}</div>
              <div className="suggest-hint">{s.email}</div>
              {s.parentName && (
                <div className="suggest-hint">Parent: {s.parentName}</div>
              )}
            </div>
          ))}
          {!filtered.length && (
            <div className="suggest-item suggest-hint">No matches</div>
          )}
        </div>
      )}
      {required && !value && (
        <div className="text-xs text-muted mt-1">Required</div>
      )}
    </div>
  );
}
