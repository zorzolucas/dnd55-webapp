import { recapForDiscord } from '@dnd55/shared';

// Publica no canal do Discord da campanha por webhook (URL validada por DISCORD_WEBHOOK_RE).
// Uma mensagem por pedaço do recap, porque cada mensagem aceita no máximo 6000 caracteres.

const COLOR = 0xe8711c; // laranja do app

async function post(webhook: string, body: object) {
  const res = await fetch(`${webhook}?wait=true`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    // allowed_mentions vazio: @everyone e menções no texto não notificam ninguém.
    body: JSON.stringify({ username: 'Taverna 5.5e', allowed_mentions: { parse: [] }, ...body }),
  });
  if (!res.ok) throw new Error(`Discord ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

export async function postRecapToDiscord(
  webhook: string,
  args: { campaignName: string; title: string; playedOn: string; recap: string; sessionUrl: string; wikiBase: string },
): Promise<boolean> {
  try {
    const chunks = recapForDiscord(args.recap, args.wikiBase);
    const [y, m, d] = args.playedOn.split('-');
    for (let i = 0; i < chunks.length; i++) {
      await post(webhook, {
        embeds: [
          {
            ...(i === 0 ? { title: args.title, url: args.sessionUrl } : {}),
            description: chunks[i],
            color: COLOR,
            ...(i === chunks.length - 1 ? { footer: { text: `${args.campaignName} · ${d}/${m}/${y}` } } : {}),
          },
        ],
      });
    }
    return true;
  } catch (e) {
    console.error('Falha ao publicar no Discord:', e);
    return false;
  }
}

export async function testDiscordWebhook(webhook: string, campaignName: string): Promise<boolean> {
  try {
    await post(webhook, {
      content: `O diário da campanha **${campaignName.replace(/[*_`~|]/g, '')}** vai publicar os recaps aqui.`,
    });
    return true;
  } catch (e) {
    console.error('Falha ao testar o webhook do Discord:', e);
    return false;
  }
}
