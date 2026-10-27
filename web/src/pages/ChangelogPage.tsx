import { useEffect } from 'react';
import changelogMd from '../../../CHANGELOG.md?raw';
import { latestDate, parseChangelog, parseInline } from '../lib/changelog';
import { getLocale, t } from '../lib/i18n';

const RELEASES = parseChangelog(changelogMd);
const LATEST = latestDate(RELEASES);
const SEEN_KEY = 'dnd55.changelogSeen';

function seen(): string {
  try {
    return localStorage.getItem(SEEN_KEY) ?? '';
  } catch {
    return '';
  }
}

// Há entrada mais nova do que a última vista neste navegador.
export const hasUnseenChanges = () => LATEST > seen();

function releaseTitle(title: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(title)) return t(title);
  return new Date(`${title}T12:00:00`).toLocaleDateString(getLocale() === 'en' ? 'en-US' : 'pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function Item({ md }: { md: string }) {
  return (
    <li>
      {parseInline(md).map((p, i) =>
        p.kind === 'bold' ? (
          <strong key={i}>{p.text}</strong>
        ) : p.kind === 'code' ? (
          <code key={i}>{p.text}</code>
        ) : p.kind === 'link' ? (
          <a key={i} href={p.href} target="_blank" rel="noreferrer">
            {p.text}
          </a>
        ) : (
          p.text
        ),
      )}
    </li>
  );
}

export function ChangelogPage() {
  useEffect(() => {
    try {
      localStorage.setItem(SEEN_KEY, LATEST);
    } catch {
      // sem armazenamento local
    }
  }, []);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">{t('Changelog')}</span>
          <h1>{t('Novidades')}</h1>
          <p className="muted">{t('O que mudou no app, das mudanças mais recentes para as mais antigas.')}</p>
          {getLocale() === 'en' && <p className="muted small">{t('As entradas estão escritas em português.')}</p>}
        </div>
      </div>
      {RELEASES.map((r) => (
        <section key={r.title} className="card changelog">
          <h2>{releaseTitle(r.title)}</h2>
          {r.sections.map((s) => (
            <div key={s.title}>
              <h3 className={`changelog-kind ${s.title.toLowerCase()}`}>{t(s.title)}</h3>
              <ul>
                {s.items.map((md, i) => (
                  <Item key={i} md={md} />
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
