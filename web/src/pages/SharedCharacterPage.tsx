import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { CharacterDto } from '@dnd55/shared';
import { CharacterSheet } from '../components/CharacterSheet';
import { RollSource } from '../components/ui';
import { api } from '../lib/api';
import { t } from '../lib/i18n';

export function SharedCharacterPage() {
  const { token } = useParams();
  const [dto, setDto] = useState<CharacterDto | null>(null);
  const [error, setError] = useState('');
  useEffect(() => void api<CharacterDto>('GET', `/shared/${token}`).then(setDto).catch((e) => setError(e.message)), [token]);

  if (error) return <p className="error center">{error}</p>;
  if (!dto) return <p className="center muted">{t('Carregando…')}</p>;
  return (
    <div>
      <p className="muted small">
        {t('Ficha de {ownerName}, compartilhada por link (só leitura).', { ownerName: dto.ownerName })}
      </p>
      <RollSource source={dto.data.name}>
        <CharacterSheet sheet={dto.data} readOnly />
      </RollSource>
    </div>
  );
}
