// Envio de e-mail pela API HTTP do Resend (https://resend.com), sem dependência nova.
// Configuração por variáveis de ambiente:
// - RESEND_API_KEY: chave da API. Sem ela, o e-mail não sai e o conteúdo vai para o
//   log do servidor (útil no desenvolvimento local).
// - EMAIL_FROM: remetente, de um domínio verificado no Resend
//   (ex.: "Taverna 5.5e <nao-responda@seudominio.com>").

export interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export async function sendEmail(email: Email): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[e-mail não enviado: falta RESEND_API_KEY] Para: ${email.to}\n${email.subject}\n${email.text}`);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM?.trim() || 'Taverna 5.5e <onboarding@resend.dev>',
      to: [email.to],
      subject: email.subject,
      text: email.text,
      html: email.html,
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function passwordResetEmail(to: string, name: string, link: string, locale: 'pt' | 'en'): Email {
  const en = locale === 'en';
  const lines = en
    ? [
        `Hi, ${name}!`,
        'Someone (hopefully you) asked to reset the password of your Taverna 5.5e account.',
        'Use the link below to choose a new password. It is valid for 1 hour and can be used once.',
        "If you didn't ask for this, ignore this email: your password stays the same.",
      ]
    : [
        `Olá, ${name}!`,
        'Alguém (esperamos que você) pediu para redefinir a senha da sua conta na Taverna 5.5e.',
        'Use o link abaixo para escolher uma nova senha. Ele vale por 1 hora e só pode ser usado uma vez.',
        'Se não foi você, ignore este e-mail: sua senha continua a mesma.',
      ];
  const button = en ? 'Choose a new password' : 'Escolher nova senha';
  return {
    to,
    subject: en ? 'Reset your password' : 'Redefinir sua senha',
    text: [lines[0], '', lines[1], lines[2], '', link, '', lines[3]].join('\n'),
    html: `<p>${escapeHtml(lines[0])}</p><p>${escapeHtml(lines[1])}<br>${escapeHtml(lines[2])}</p>
<p><a href="${escapeHtml(link)}">${escapeHtml(button)}</a></p>
<p style="color:#666;font-size:12px">${escapeHtml(lines[3])}</p>`,
  };
}
