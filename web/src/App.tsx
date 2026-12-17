import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { DiceProvider, DiceSettingsButton } from './components/ui';
import { useAuth } from './lib/auth';
import { EditionSwitch, useEdition } from './lib/edition';
import { ChangelogPage, hasUnseenChanges } from './pages/ChangelogPage';
import { CampaignPage } from './pages/CampaignPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { CharacterPage } from './pages/CharacterPage';
import { CharacterPrintPage } from './pages/CharacterPrintPage';
import { CreateCharacterPage } from './pages/CreateCharacterPage';
import { EncounterGeneratorPage } from './pages/EncounterGeneratorPage';
import { EncounterPage } from './pages/EncounterPage';
import { CampaignsPage, CharactersPage, HomePage } from './pages/HomePage';
import { ImportMonstersPage } from './pages/ImportMonstersPage';
import { JournalPage } from './pages/JournalPage';
import { SessionPage } from './pages/SessionPage';
import { WikiIndexPage, WikiPageView } from './pages/WikiPage';
import { LoginPage } from './pages/LoginPage';
import { LootGeneratorPage } from './pages/LootGeneratorPage';
import { MapRoute, MapsPage } from './pages/MapPage';
import { MarketPage } from './pages/MarketPage';
import { EditCharacterPage } from './pages/EditCharacterPage';
import { MonsterCatalogPage } from './pages/MonsterCatalogPage';
import { MonsterPage } from './pages/MonsterPage';
import { MonsterPrintPage } from './pages/MonsterPrintPage';
import { MonstersPage } from './pages/MonstersPage';
import { SharedCharacterPage } from './pages/SharedCharacterPage';
import { LanguageSwitch, t, useLocale } from './lib/i18n';
import { MainTabs } from './lib/nav';

function crumb(path: string): string | null {
  if (path === '/fichas') return t('Fichas');
  if (path === '/campanhas') return t('Campanhas');
  if (path === '/personagens/novo') return t('Nova ficha');
  if (path.endsWith('/mercado')) return t('Mercado');
  if (path.endsWith('/imprimir') && !path.startsWith('/monstros')) return t('Imprimir ficha');
  if (path.startsWith('/personagens/')) return t('Ficha');
  if (path === '/monstros') return t('Bestiário');
  if (path === '/monstros/importar') return t('Importar monstros');
  if (path === '/monstros/catalogo') return t('Catálogo de monstros');
  if (path === '/monstros/imprimir') return t('Referência rápida');
  if (path.startsWith('/monstros/')) return t('Monstro');
  if (/^\/campanhas\/[^/]+\/diario/.test(path)) return t('Diário');
  if (/^\/campanhas\/[^/]+\/wiki/.test(path)) return t('Wiki');
  if (path.startsWith('/campanhas/')) return t('Campanha');
  if (path.startsWith('/combates/')) return t('Combate');
  if (path === '/encontros/gerar') return t('Gerar encontro');
  if (path === '/tesouro/gerar') return t('Gerar tesouro');
  if (path === '/mapas') return t('Mapas');
  if (path.startsWith('/mapas/')) return t('Mapa');
  if (path.startsWith('/s/')) return t('Ficha compartilhada');
  if (path === '/novidades') return t('Novidades');
  return null;
}

export function App() {
  const { user, loading, logout } = useAuth();
  const { pathname } = useLocation();
  const { edition } = useEdition();
  // Trocar o idioma renderiza o app inteiro de novo.
  useLocale();
  if (loading) return <p className="center muted">{t('Carregando…')}</p>;
  const here = crumb(pathname);

  return (
    <DiceProvider>
      <header className="topbar">
        <div className="crumbs">
          <Link to="/" className="brand">
            <D20 />
            Taverna {edition === '2014' ? '5e' : '5.5e'}
          </Link>
          {here && (
            <>
              <span className="sep">/</span>
              <span className="here">{here}</span>
            </>
          )}
        </div>
        {user && <MainTabs className="top" />}
        <nav>
          <LanguageSwitch />
          {user && (
            <>
              <EditionSwitch />
              <DiceSettingsButton />
              <Link to="/novidades" className="news-link top-news">
                {t('Novidades')}
                {pathname !== '/novidades' && hasUnseenChanges() && <span className="news-dot" title={t('Há novidades')} />}
              </Link>
              <span className="muted small user-name">{user.displayName}</span>
              <button className="link" onClick={logout}>
                {t('Sair')}
              </button>
            </>
          )}
        </nav>
      </header>
      <main className={user ? 'with-tabs' : ''}>
        <Routes>
          <Route path="/s/:token" element={<SharedCharacterPage />} />
          <Route path="/s/:token/imprimir" element={<CharacterPrintPage />} />
          <Route path="/novidades" element={<ChangelogPage />} />
          <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
          {user ? (
            <>
              <Route path="/" element={<HomePage />} />
              <Route path="/fichas" element={<CharactersPage />} />
              <Route path="/campanhas" element={<CampaignsPage />} />
              <Route path="/personagens/novo" element={<CreateCharacterPage key={edition} />} />
              <Route path="/personagens/:id" element={<CharacterPage />} />
              <Route path="/personagens/:id/mercado" element={<MarketPage />} />
              <Route path="/personagens/:id/editar" element={<EditCharacterPage />} />
              <Route path="/personagens/:id/imprimir" element={<CharacterPrintPage />} />
              <Route path="/personagens/:id/subir-nivel" element={<EditCharacterPage key="subir-nivel" levelUp />} />
              <Route path="/campanhas/:id" element={<CampaignPage />} />
              <Route path="/campanhas/:id/diario" element={<JournalPage />} />
              <Route path="/campanhas/:id/diario/:sid" element={<SessionPage />} />
              <Route path="/campanhas/:id/wiki" element={<WikiIndexPage />} />
              <Route path="/campanhas/:id/wiki/:slug" element={<WikiPageView />} />
              <Route path="/combates/:id" element={<EncounterPage />} />
              <Route path="/encontros/gerar" element={<EncounterGeneratorPage />} />
              <Route path="/tesouro/gerar" element={<LootGeneratorPage />} />
              <Route path="/mapas" element={<MapsPage />} />
              <Route path="/mapas/:id" element={<MapRoute />} />
              <Route path="/monstros" element={<MonstersPage />} />
              <Route path="/monstros/importar" element={<ImportMonstersPage />} />
              <Route path="/monstros/catalogo" element={<MonsterCatalogPage />} />
              <Route path="/monstros/imprimir" element={<MonsterPrintPage />} />
              <Route path="/monstros/:id" element={<MonsterPage />} />
              <Route path="*" element={<Navigate to="/" />} />
            </>
          ) : (
            <Route path="*" element={<LoginPage />} />
          )}
        </Routes>
      </main>
      {user && <MainTabs className="bottom" />}
    </DiceProvider>
  );
}

function D20() {
  return (
    <svg
      className="brand-mark"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 2 21 7v10l-9 5-9-5V7z" />
      <path d="M12 2 7.5 9.5h9zM7.5 9.5 12 17l4.5-7.5M3 7l4.5 2.5M21 7l-4.5 2.5M12 17v5M3 17l9 0 9 0" />
    </svg>
  );
}
