export const meta = {
  title: 'Public AI',
  description: 'Tanya AI publik dan tampilkan jawaban sebagai Rich Message.',
  usage: '{prefix}ai <pertanyaan>',
  category: 'AI',
  emoji: 'premium',
  aliases: ['publicai', 'askai']
}

const API_ENDPOINT = 'https://api-faa.my.id/faa/publicai'
const API_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.PUBLICAI_TIMEOUT_MS || 45000)
)

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function errText(error) {
  return String(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.response?.data?.description ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .slice(0, 180)
}

async function askPublicAi(text) {
  const url = new URL(API_ENDPOINT)
  url.searchParams.set('text', String(text || '').trim())

  const response = await fetch(url, {
    method: 'GET',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    redirect: 'follow',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
      'User-Agent': 'Mozilla/5.0'
    }
  })

  if (!response.ok) {
    const error = new Error(`AI_HTTP_${response.status}`)
    error.status = response.status
    throw error
  }

  const json = await response.json()

  const result =
    typeof json?.result === 'string'
      ? json.result
      : typeof json?.message === 'string'
        ? json.message
        : typeof json?.answer === 'string'
          ? json.answer
          : ''

  if (!result.trim()) {
    throw new Error('AI_RESULT_EMPTY')
  }

  return result.trim()
}

function resultHtml(rich, self, question, answer) {
  const user = self?.username
    ? `<b>@${esc(self.username)}</b>`
    : `<code>${Number(self?.id || 0)}</code>`

  return `
<h2>${rich.emoji('premium')} PUBLIC AI</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('user')} Userbot</th>
  <td>${user}</td>
</tr>
<tr>
  <th>${rich.emoji('code')} Pertanyaan</th>
  <td>${esc(question)}</td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>SUCCESS</b></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} ${esc(answer)}</blockquote>`
}

function usageHtml(rich, prefix) {
  return `
<h2>${rich.emoji('info')} FORMAT PUBLIC AI</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(prefix)}ai &lt;pertanyaan&gt;</code></td>
</tr>
<tr>
  <th>${rich.emoji('info')} Contoh</th>
  <td><code>${esc(prefix)}ai hai boleh kenalan?</code></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} Tulis pertanyaan setelah command AI.</blockquote>`
}

export async function run({
  self,
  rawArgs,
  prefix,
  rich
}) {
  const question = String(rawArgs || '').trim()

  if (!question) {
    return rich.reply(
      usageHtml(rich, prefix),
      {
        title: 'Public AI',
        description: 'Masukkan pertanyaan.'
      }
    )
  }

  try {
    const answer = await askPublicAi(question)

    return rich.reply(
      resultHtml(
        rich,
        self,
        question,
        answer
      ),
      {
        title: 'Public AI',
        description: String(answer).slice(0, 90)
      }
    )
  } catch (error) {
    console.error('[PUBLICAI ERROR]', error)

    return rich.reply(`
<h2>${rich.emoji('cancel')} PUBLIC AI GAGAL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Pertanyaan</th>
  <td>${esc(question)}</td>
</tr>
<tr>
  <th>${rich.emoji('warning')} Error</th>
  <td><code>${esc(errText(error))}</code></td>
</tr>
</table>

<blockquote>${rich.emoji('time')} AI belum memberikan jawaban. Coba lagi beberapa saat.</blockquote>`, {
      title: 'Public AI Gagal',
      description: 'Permintaan AI gagal.'
    })
  }
}

export default function register({ registry }) {
  registry.register(
    ['ai', 'publicai', 'askai'],
    run,
    {
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
