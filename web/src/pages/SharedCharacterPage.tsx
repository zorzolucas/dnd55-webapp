import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { CharacterDto } from '@dnd55/shared';
import { CharacterSheet } from '../components/CharacterSheet';
import { api } from '../lib/api';

export function SharedCharacterPage() {
  const { token } = useParams();
  const [dto, setDto] = useState<CharacterDto | null>(null);
  const [error, setError] = useState('');
  useEffect(() => void api<CharacterDto>('GET', `/shared/${token}`).then(setDto).catch((e) => setError(e.message)), [token]);

  if (error) return <p className="error center">{error}</p>;
  if (!dto) return <p className="center muted">Carregando…</p>;
  return (
    <div>
      <p className="muted small">Ficha de {dto.ownerName}, compartilhada por link (só leitura).</p>
      <CharacterSheet sheet={dto.data} readOnly />
    </div>
  );
}
