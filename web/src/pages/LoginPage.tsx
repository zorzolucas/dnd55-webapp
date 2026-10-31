import { useState, type FormEvent } from 'react';
import { PasswordInput } from '../components/PasswordInput';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { getLocale, t } from '../lib/i18n';

type Mode = 'login' | 'register' | 'forgot';

export function LoginPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  function go(next: Mode) {
    setMode(next);
    setError('');
    setSent(false);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else if (mode === 'register') await register(email, name, password);
      else {
        await api('POST', '/auth/forgot-password', { email, locale: getLocale() });
        setSent(true);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const title = mode === 'login' ? t('Entrar') : mode === 'register' ? t('Criar conta') : t('Recuperar senha');

  return (
    <form className="card auth" onSubmit={submit}>
      <h1>{title}</h1>
      {mode === 'forgot' && (
        <p className="muted small">{t('Digite o e-mail da sua conta e enviaremos um link para criar uma nova senha.')}</p>
      )}
      <label>
        {t('E-mail')}
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
      </label>
      {mode === 'register' && (
        <label>
          {t('Nome de exibição')}
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
      )}
      {mode !== 'forgot' && (
        <label>
          {t('Senha')}
          <PasswordInput
            value={password}
            minLength={mode === 'register' ? 8 : undefined}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            required
          />
        </label>
      )}
      {mode === 'login' && (
        <button type="button" className="link forgot-link" onClick={() => go('forgot')}>
          {t('Esqueci minha senha')}
        </button>
      )}
      {error && <p className="error">{error}</p>}
      {sent ? (
        <p className="ok-note">
          {t('Se existir uma conta com esse e-mail, enviamos um link para redefinir a senha. Ele vale por 1 hora.')}
        </p>
      ) : (
        <button className="primary" disabled={busy}>
          {mode === 'forgot' ? t('Enviar link') : title}
        </button>
      )}
      {mode === 'forgot' ? (
        <button type="button" className="link" onClick={() => go('login')}>
          {t('Voltar para o login')}
        </button>
      ) : (
        <button type="button" className="link" onClick={() => go(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? t('Não tem conta? Cadastre-se') : t('Já tenho conta')}
        </button>
      )}
    </form>
  );
}
