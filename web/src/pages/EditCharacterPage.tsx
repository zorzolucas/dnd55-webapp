import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { canLevelUp, mergeEditedSheet, type CharacterDto, type CharacterSheet } from '@dnd55/shared';
import { ApiError, api } from '../lib/api';
import { useCharacterCatalog } from '../lib/catalog';
import { wizardStateFor } from '../lib/characterWizard';
import { useFollowEdition } from '../lib/edition';
import { t } from '../lib/i18n';
import { CreateCharacterPage } from './CreateCharacterPage';

// Edição guiada de uma ficha pronta: o assistente de criação reabre com as escolhas
// dela, e ao salvar a ficha refeita é mesclada com o que aconteceu em jogo. Subir de
// nível (levelUp) é a mesma edição, com um nível a mais e só as etapas que mudam.
export function EditCharacterPage({ levelUp = false }: { levelUp?: boolean } = {}) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [dto, setDto] = useState<CharacterDto | null>(null);
  const [error, setError] = useState('');
  const { data: catalog, error: catalogError } = useCharacterCatalog();
  const catalogDone = !!catalog || !!catalogError;

  useEffect(() => {
    api<CharacterDto>('GET', `/characters/${id}`).then(setDto, (e: Error) => setError(e.message));
  }, [id]);
  useFollowEdition(dto?.data.edition);

  const initial = useMemo(() => (dto && catalogDone ? wizardStateFor(dto.data, catalog) : null), [dto, catalogDone, catalog]);

  const save = useCallback(
    async (built: CharacterSheet, keepInventory: boolean, extraHp = 0) => {
      if (!dto) return;
      const put = (current: CharacterDto) =>
        api<CharacterDto>('PUT', `/characters/${id}`, {
          version: current.version,
          data: mergeEditedSheet(current.data, built, { keepInventory, extraHp }),
        });
      try {
        await put(dto);
      } catch (e) {
        // Alguém salvou a ficha nesse meio-tempo: mescla de novo com a versão atual.
        if (!(e instanceof ApiError && e.status === 409)) throw e;
        await put(e.body.current);
      }
      navigate(`/personagens/${id}`);
    },
    [dto, id, navigate],
  );

  if (error) return <p className="error center">{error}</p>;
  if (!dto || !initial) return <p className="center muted">{t('Carregando…')}</p>;
  if (dto.access === 'view') return <p className="error center">{t('Você só pode ver esta ficha.')}</p>;
  if (levelUp && !canLevelUp(dto.data, { gm: !!dto.gm, inCampaign: dto.campaignIds.length > 0 }))
    return <p className="error center">{t('O mestre da campanha ainda não liberou o próximo nível.')}</p>;
  return (
    <CreateCharacterPage
      edit={{
        sheet: dto.data,
        initial: initial.state,
        legacy: initial.legacy,
        levelUp,
        save,
        cancel: () => navigate(`/personagens/${id}`),
      }}
    />
  );
}
