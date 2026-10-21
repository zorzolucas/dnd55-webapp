import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { CampaignPage } from './pages/CampaignPage';
import { CharacterPage } from './pages/CharacterPage';
import { CreateCharacterPage } from './pages/CreateCharacterPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { SharedCharacterPage } from './pages/SharedCharacterPage';

export function App() {
  const { user, loading, logout } = useAuth();
  if (loading) return <p className="center muted">Carregando…</p>;

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          Taverna 5.5e
        </Link>
        {user && (
          <nav>
            <span className="muted">{user.displayName}</span>
            <button className="link" onClick={logout}>
              Sair
            </button>
          </nav>
        )}
      </header>
      <main>
        <Routes>
          <Route path="/s/:token" element={<SharedCharacterPage />} />
          {user ? (
            <>
              <Route path="/" element={<HomePage />} />
              <Route path="/personagens/novo" element={<CreateCharacterPage />} />
              <Route path="/personagens/:id" element={<CharacterPage />} />
              <Route path="/campanhas/:id" element={<CampaignPage />} />
              <Route path="*" element={<Navigate to="/" />} />
            </>
          ) : (
            <Route path="*" element={<LoginPage />} />
          )}
        </Routes>
      </main>
    </>
  );
}
