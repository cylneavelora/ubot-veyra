export const meta = {
  title: 'Lirik Lagu',
  description: 'Cari lirik lagu lengkap berdasarkan judul lagu.',
  usage: '{prefix}lirik <nama lagu>',
  category: 'Music',
  emoji: 'premium',
  aliases: ['lyrics']
}

const API_URL = 'https://api-faa.my.id/faa/lyrics'

const REQUEST_TIMEOUT_MS = Math.max(
  8000,
  Number(process.env.LIRIK_TIMEOUT_MS || 20000)
)

// Premium emoji tambahan yang dipakai acak agar hasil Rich lebih hidup.
const RICH_EMOJI = {
  stats: "5231200819986047254",
  fire: "5424972470023104089",
  check: "5206607081334906820",
  urgent: "5224607267797606837",
  news: "5456140674028019486",
  admin: "6269097065976961361",
  support: "6120933257044300971",
  sender: "5334998226636390258",
  red: "6122945749870187150",
  green: "5861665979968262792",
  bughdr: "6309739615649538026",
  proses: "5316698440434989602",
  effn: "6104969812792842196",
  effx: "5411590687663608498",
  cd: "6084396322444544568",
  dtk: "6044024639179460298",
  stusr: "5330237710655306682",
  pux: "6125115309650089324",
  fray: "6255963721705719771",
  ausr: "6120541225314426828",
  anam: "6012525821477000612",
  atps: "5857472077547703742",
  aver: "6282641460093260838",
  amode: "6266851803103499415",
  adev: "5830294593945475468",
  multi: "6064617293671831675"
}

const RICH_EMOJI_FALLBACK = {
  stats: "📊",
  fire: "🔥",
  check: "✅",
  urgent: "⚠️",
  news: "📰",
  admin: "🛡️",
  support: "💬",
  sender: "👤",
  red: "🔴",
  green: "🟢",
  bughdr: "🐞",
  proses: "⚙️",
  effn: "✨",
  effx: "💫",
  cd: "⏳",
  dtk: "⏱️",
  stusr: "👥",
  pux: "💎",
  fray: "⚡",
  ausr: "🙋",
  anam: "🏷️",
  atps: "📌",
  aver: "✅",
  amode: "🔧",
  adev: "🧑‍💻",
  multi: "🎯"
}

const CORE_EMOJI_POOL = [
  'premium',
  'sparkle',
  'star',
  'check',
  'folder',
  'pay',
  'time',
  'status',
  'info',
  'rocket',
  'shield',
  'chart',
  'user',
  'image',
  'calendar',
  'location',
  'success',
  'warning',
  'database',
  'code',
  'link'
]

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
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220)
}

function customPremiumEmoji(key) {
  const id = RICH_EMOJI[key]

  if (!id) {
    return ''
  }

  return `<tg-emoji emoji-id="${id}">${RICH_EMOJI_FALLBACK[key] || '✨'}</tg-emoji>`
}

function shuffleArray(input = []) {
  const rows = [...input]

  for (
    let index = rows.length - 1;
    index > 0;
    index--
  ) {
    const randomIndex =
      Math.floor(
        Math.random() *
        (index + 1)
      )

    ;[
      rows[index],
      rows[randomIndex]
    ] = [
      rows[randomIndex],
      rows[index]
    ]
  }

  return rows
}

function createPremiumEmojiDeck(rich) {
  const custom =
    Object.keys(RICH_EMOJI)
      .map(
        (key) => ({
          type: 'custom',
          key
        })
      )

  const core =
    CORE_EMOJI_POOL
      .map(
        (key) => ({
          type: 'core',
          key
        })
      )

  let deck =
    shuffleArray([
      ...custom,
      ...core
    ])

  return function emoji() {
    if (!deck.length) {
      deck =
        shuffleArray([
          ...custom,
          ...core
        ])
    }

    const item =
      deck.shift()

    if (item?.type === 'custom') {
      return customPremiumEmoji(
        item.key
      )
    }

    try {
      return rich.emoji(
        item?.key ||
        'sparkle'
      )
    } catch {
      return '✨'
    }
  }
}

function cleanText(value = '') {
  return String(value ?? '')
    .trim()
    .replace(/\r/g, '')
}

function parseTimedLyrics(raw = '') {
  const source =
    cleanText(raw)

  if (!source) {
    return []
  }

  const rows = []

  for (const lineRaw of source.split('\n')) {
    const line =
      lineRaw.trim()

    if (!line) {
      continue
    }

    const match =
      line.match(
        /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/
      )

    if (!match) {
      rows.push({
        time: '',
        seconds: null,
        text: line
      })

      continue
    }

    const minute =
      Number(match[1] || 0)

    const second =
      Number(match[2] || 0)

    const fractionRaw =
      String(match[3] || '')

    const fraction =
      fractionRaw
        ? Number(
            `0.${fractionRaw}`
          )
        : 0

    const lyricText =
      String(
        match[4] || ''
      ).trim()

    if (!lyricText) {
      continue
    }

    rows.push({
      time:
        `${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`,
      seconds:
        minute * 60 +
        second +
        fraction,
      text:
        lyricText
    })
  }

  return rows
}

function buildLyricsHtml(
  rich,
  lyrics = []
) {
  const emoji =
    createPremiumEmojiDeck(rich)

  if (!lyrics.length) {
    return `
<p>${emoji()} Lirik tidak tersedia.</p>`
  }

  const lines = []

  let previousSeconds = null

  for (const row of lyrics) {
    if (
      previousSeconds !== null &&
      row.seconds !== null &&
      row.seconds - previousSeconds >= 9
    ) {
      lines.push('')
    }

    const time =
      row.time
        ? `<code>${esc(row.time)}</code> `
        : ''

    lines.push(
      `${time}${esc(row.text)}`
    )

    if (row.seconds !== null) {
      previousSeconds =
        row.seconds
    }
  }

  return `
<p>${emoji()} <b>LIRIK LAGU</b></p>
<p>${lines.join('\n')}</p>`
}

async function fetchLyrics(query) {
  const url =
    new URL(API_URL)

  url.searchParams.set(
    'q',
    query
  )

  const response =
    await fetch(
      url,
      {
        method: 'GET',
        signal:
          AbortSignal.timeout(
            REQUEST_TIMEOUT_MS
          ),
        headers: {
          'Accept':
            'application/json',
          'User-Agent':
            'Mozilla/5.0 CelineUserbot/Lirik'
        }
      }
    )

  const json =
    await response.json()
      .catch(() => null)

  if (!response.ok) {
    throw new Error(
      `LYRICS_HTTP_${response.status}`
    )
  }

  if (
    json?.status !== true ||
    !json?.result
  ) {
    throw new Error(
      String(
        json?.message ||
        json?.error ||
        'LIRIK_TIDAK_DITEMUKAN'
      )
    )
  }

  const result =
    json.result

  const cover =
    String(
      result?.cover?.hd ||
      result?.cover?.large ||
      result?.cover?.medium ||
      result?.cover?.small ||
      result?.cover ||
      ''
    ).trim()

  return {
    title:
      cleanText(
        result?.title ||
        query
      ),
    artist:
      cleanText(
        result?.artist ||
        '-'
      ),
    album:
      cleanText(
        result?.album ||
        '-'
      ),
    genre:
      cleanText(
        result?.genre ||
        '-'
      ),
    releaseDate:
      cleanText(
        result?.release_date ||
        result?.releaseDate ||
        '-'
      ),
    lyrics:
      parseTimedLyrics(
        result?.lyrics ||
        ''
      ),
    cover,
    shareUrl:
      String(
        result?.share_url ||
        result?.shareUrl ||
        ''
      ).trim()
  }
}

function buildKeyboard(
  rich,
  shareUrl
) {
  if (
    !/^https?:\/\//i.test(
      shareUrl
    )
  ) {
    return undefined
  }

  return {
    inline_keyboard: [
      [
        rich.button(
          'BUKA LAGU',
          {
            url:
              shareUrl,
            style:
              'primary',
            emoji:
              RICH_EMOJI.fire
          }
        )
      ]
    ]
  }
}

function helpHtml(
  rich,
  prefix
) {
  const emoji =
    createPremiumEmojiDeck(rich)

  return `
<h2>${emoji()} LIRIK LAGU ${emoji()}</h2>

<table bordered striped>
<tr>
  <th>${emoji()} Command</th>
  <td><code>${esc(prefix)}lirik nama lagu</code></td>
</tr>
<tr>
  <th>${emoji()} Alias</th>
  <td><code>${esc(prefix)}lyrics nama lagu</code></td>
</tr>
<tr>
  <th>${emoji()} Contoh</th>
  <td><code>${esc(prefix)}lirik kicau mania</code></td>
</tr>
<tr>
  <th>${emoji()} Output</th>
  <td><b>COVER • INFO LAGU • LIRIK LENGKAP</b></td>
</tr>
</table>

<p>${emoji()} Masukkan judul lagu yang ingin dicari.</p>

<footer>${emoji()} MUSIC LYRICS • FULL RICH</footer>`
}

function resultHtml(
  rich,
  result
) {
  const emoji =
    createPremiumEmojiDeck(rich)

  const coverHtml =
    /^https?:\/\//i.test(
      result.cover
    )
      ? `<img src="${esc(result.cover)}"/>`
      : ''

  const genreRow =
    result.genre &&
    result.genre !== '-'
      ? `
<tr>
  <th>${emoji()} Genre</th>
  <td><b>${esc(result.genre)}</b></td>
</tr>`
      : ''

  const releaseRow =
    result.releaseDate &&
    result.releaseDate !== '-'
      ? `
<tr>
  <th>${emoji()} Rilis</th>
  <td><b>${esc(result.releaseDate)}</b></td>
</tr>`
      : ''

  return `
${coverHtml}

<h2>${emoji()} ${esc(result.title)} ${emoji()}</h2>

<p>${emoji()} <b>MUSIC INFORMATION</b></p>

<table bordered striped>
<tr>
  <th>${emoji()} Judul</th>
  <td><b>${esc(result.title)}</b></td>
</tr>
<tr>
  <th>${emoji()} Artist</th>
  <td><b>${esc(result.artist)}</b></td>
</tr>
<tr>
  <th>${emoji()} Album</th>
  <td><b>${esc(result.album)}</b></td>
</tr>
${genreRow}
${releaseRow}
<tr>
  <th>${emoji()} Status</th>
  <td><b>LYRICS FOUND • READY</b></td>
</tr>
</table>

${buildLyricsHtml(
  rich,
  result.lyrics
)}

<footer>${emoji()} ${esc(result.title)} • ${emoji()} ${esc(result.artist)} • ${emoji()} LYRICS</footer>`
}

function errorHtml(
  rich,
  prefix,
  error
) {
  const emoji =
    createPremiumEmojiDeck(rich)

  return `
<h2>${emoji()} LIRIK TIDAK DITEMUKAN</h2>

<table bordered striped>
<tr>
  <th>${emoji()} Format</th>
  <td><code>${esc(prefix)}lirik nama lagu</code></td>
</tr>
<tr>
  <th>${emoji()} Error</th>
  <td><code>${esc(errText(error))}</code></td>
</tr>
</table>

<p>${emoji()} Coba gunakan judul lagu yang lebih lengkap atau nama artisnya.</p>

<footer>${emoji()} MUSIC LYRICS • SEARCH FAILED</footer>`
}

export async function run({
  rawArgs,
  prefix,
  rich
}) {
  const query =
    cleanText(rawArgs)

  if (!query) {
    return rich.reply(
      helpHtml(
        rich,
        prefix
      ),
      {
        title:
          'Lirik Lagu',
        description:
          'Cari lirik berdasarkan nama lagu'
      }
    )
  }

  try {
    const result =
      await fetchLyrics(
        query
      )

    const replyMarkup =
      buildKeyboard(
        rich,
        result.shareUrl
      )

    return rich.reply(
      resultHtml(
        rich,
        result
      ),
      {
        title:
          `${result.title} • Lyrics`,
        description:
          `${result.artist} • ${result.album}`,
        thumbnailUrl:
          result.cover || '',
        ...(replyMarkup
          ? {
              replyMarkup
            }
          : {})
      }
    )
  } catch (error) {
    console.error(
      '[LIRIK ERROR]',
      error?.stack ||
      error?.message ||
      error
    )

    return rich.reply(
      errorHtml(
        rich,
        prefix,
        error
      ),
      {
        title:
          'Lirik Lagu Gagal',
        description:
          errText(error)
      }
    )
  }
}

export default function register({
  registry
}) {
  registry.register(
    [
      'lirik',
      'lyrics'
    ],
    run,
    {
      description:
        meta.description,
      usage:
        meta.usage,
      category:
        meta.category,
      emoji:
        meta.emoji
    }
  )
}
