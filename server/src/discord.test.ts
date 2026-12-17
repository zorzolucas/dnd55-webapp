import { afterEach, describe, expect, it, vi } from 'vitest';
import { postRecapToDiscord } from './discord';

afterEach(() => vi.unstubAllGlobals());

describe('postRecapToDiscord', () => {
  it('manda um embed por pedaço, sem notificar menções, e avisa quando o Discord recusa', async () => {
    const calls: { url: string; body: any }[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return new Response('{}', { status: 200 });
    });
    const ok = await postRecapToDiscord('https://discord.com/api/webhooks/1/x', {
      campaignName: 'Crônicas',
      title: 'Sessão 1: A mina',
      playedOn: '2026-12-10',
      recap: `${'a'.repeat(3000)}\n\n${'b'.repeat(3000)} @everyone [[Bram]]`,
      sessionUrl: 'https://app/campanhas/c/diario/s',
      wikiBase: 'https://app/campanhas/c/wiki',
    });
    expect(ok).toBe(true);
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toBe('https://discord.com/api/webhooks/1/x?wait=true');
    expect(calls[0].body.allowed_mentions).toEqual({ parse: [] });
    expect(calls[0].body.embeds[0]).toMatchObject({ title: 'Sessão 1: A mina', url: 'https://app/campanhas/c/diario/s' });
    expect(calls[1].body.embeds[0].title).toBeUndefined();
    expect(calls[1].body.embeds[0].description).toContain('[Bram](https://app/campanhas/c/wiki/bram)');
    expect(calls[1].body.embeds[0].footer.text).toBe('Crônicas · 10/12/2026');

    vi.stubGlobal('fetch', async () => new Response('Unknown Webhook', { status: 404 }));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(
      await postRecapToDiscord('https://discord.com/api/webhooks/1/x', {
        campaignName: 'C', title: 'T', playedOn: '2026-12-10', recap: 'oi', sessionUrl: 'u', wikiBase: 'w',
      }),
    ).toBe(false);
  });
});
