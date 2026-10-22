import { useState, type FormEvent } from 'react';
import { useAuth } from '../lib/auth';
import { t } from '../lib/i18n';

export function LoginPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'login') await login(email, password);
      else await register(email, name, password);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <form className="card auth" onSubmit={submit}>
      <h1>{mode === 'login' ? t('Entrar') : t('Criar conta')}</h1>
      <label>
        {t('E-mail')}
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      {mode === 'register' && (
        <label>
          {t('Nome de exibição')}
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
      )}
      <label>
        {t('Senha')}
        <input
          type="password"
          value={password}
          minLength={mode === 'register' ? 8 : undefined}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="primary">{mode === 'login' ? t('Entrar') : t('Criar conta')}</button>
      <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
        {mode === 'login' ? t('Não tem conta? Cadastre-se') : t('Já tenho conta')}
      </button>
    </form>
  );
}
