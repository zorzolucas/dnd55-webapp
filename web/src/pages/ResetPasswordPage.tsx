import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PasswordInput } from '../components/PasswordInput';
import { useAuth } from '../lib/auth';
import { t } from '../lib/i18n';

// Aberta pelo link do e-mail de recuperação (/redefinir-senha?token=...).
export function ResetPasswordPage() {
  const { resetPassword } = useAuth();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== confirm) return setError(t('As senhas não conferem.'));
    setBusy(true);
    try {
      await resetPassword(token, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form className="card auth" onSubmit={submit}>
      <h1>{t('Nova senha')}</h1>
      {!token ? (
        <p className="error">{t('Link de redefinição inválido ou expirado.')}</p>
      ) : (
        <>
          <label>
            {t('Nova senha')}
            <PasswordInput
              value={password}
              minLength={8}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              autoFocus
            />
          </label>
          <label>
            {t('Confirme a nova senha')}
            <PasswordInput
              value={confirm}
              minLength={8}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={busy}>
            {t('Salvar nova senha')}
          </button>
        </>
      )}
      <button type="button" className="link" onClick={() => navigate('/', { replace: true })}>
        {t('Voltar para o login')}
      </button>
    </form>
  );
}
