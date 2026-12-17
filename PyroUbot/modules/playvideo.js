export const meta = {
  title: 'Play Video',
  description: 'Cari video YouTube lalu tampilkan video + info dalam satu Rich Message.',
  usage: '{prefix}playvideo <nama video>',
  category: 'Video',
  emoji: 'premium',
  aliases: ['playvid', 'playyt', 'playyoutube']
}

const API_URL = 'https://api-faa.my.id/faa/ytplayvid'

const REQUEST_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.PLAYVIDEO_TIMEOUT_MS || 45000)
)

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

function clean(value = '') {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

async function fetchVideo(query) {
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
        redirect: 'follow',
        cache: 'no-store',
        signal:
          AbortSignal.timeout(
            REQUEST_TIMEOUT_MS
          ),
        headers: {
          'Accept':
            'application/json',
          'Cache-Control':
            'no-cache',
          'User-Agent':
            'Mozilla/5.0 CelineUserbot/PlayVideo'
        }
      }
    )

  const json =
    await response.json()
      .catch(() => null)

  if (!response.ok) {
    throw new Error(
      `YTPLAYVID_HTTP_${response.status}`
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
        'VIDEO_TIDAK_DITEMUKAN'
      )
    )
  }

  const result =
    json.result

  const downloadUrl =
    clean(
      result?.download_url ||
      result?.downloadUrl ||
      result?.url ||
      ''
    )

  const searchedUrl =
    clean(
      result?.searched_url ||
      result?.searchedUrl ||
      ''
    )

  const title =
    clean(
      result?.searched_title ||
      result?.title ||
      query
    )

  const format =
    clean(
      result?.format ||
      'mp4'
    )

  if (
    !/^https?:\/\//i.test(
      downloadUrl
    )
  ) {
    throw new Error(
      'DOWNLOAD_URL_INVALID'
    )
  }

  return {
    title,
    format,
    downloadUrl,
    searchedUrl,
    source:
      clean(
        json?.source ||
        'yt-search'
      )
  }
}

function buildKeyboard(
  rich,
  video
) {
  if (
    !/^https?:\/\//i.test(
      video.searchedUrl
    )
  ) {
    return undefined
  }

  try {
    return {
      inline_keyboard: [
        [
          rich.button(
            'BUKA YOUTUBE',
            {
              url:
                video.searchedUrl,
              style:
                'primary',
              emoji:
                RICH_EMOJI.fire
            }
          )
        ]
      ]
    }
  } catch {
    return {
      inline_keyboard: [
        [
          {
            text:
              'BUKA YOUTUBE',
            url:
              video.searchedUrl
          }
        ]
      ]
    }
  }
}

function helpHtml(
  rich,
  prefix
) {
  const emoji =
    createPremiumEmojiDeck(rich)

  return `
<h2>${emoji()} PLAY VIDEO ${emoji()}</h2>

<table bordered striped>
<tr>
  <th>${emoji()} Command</th>
  <td><code>${esc(prefix)}playvideo nama video</code></td>
</tr>
<tr>
  <th>${emoji()} Alias</th>
  <td><code>${esc(prefix)}playvid</code> • <code>${esc(prefix)}playyt</code> • <code>${esc(prefix)}playyoutube</code></td>
</tr>
<tr>
  <th>${emoji()} Contoh</th>
  <td><code>${esc(prefix)}playvideo negoro angin</code></td>
</tr>
<tr>
  <th>${emoji()} Output</th>
  <td><b>VIDEO + INFO DALAM SATU RICH MESSAGE</b></td>
</tr>
</table>

<p>${emoji()} Masukkan nama video YouTube yang ingin dicari.</p>

<footer>${emoji()} PLAY VIDEO • ${emoji()} YOUTUBE SEARCH</footer>`
}

function resultHtml(
  rich,
  query,
  video
) {
  const emoji =
    createPremiumEmojiDeck(rich)

  return `
<video src="${esc(video.downloadUrl)}"></video>

<h2>${emoji()} 「 PLAY VIDEO 」 ${emoji()}</h2>

<p>${emoji()} <b>VIDEO INFORMATION</b></p>

<table bordered striped>
<tr>
  <th>${emoji()} Judul</th>
  <td><b>${esc(video.title)}</b></td>
</tr>
<tr>
  <th>${emoji()} Query</th>
  <td><code>${esc(query)}</code></td>
</tr>
<tr>
  <th>${emoji()} Format</th>
  <td><b>${esc(video.format.toUpperCase())}</b></td>
</tr>
<tr>
  <th>${emoji()} Source</th>
  <td><b>${esc(video.source.toUpperCase())}</b></td>
</tr>
<tr>
  <th>${emoji()} Status</th>
  <td><b>READY • VIDEO FOUND</b></td>
</tr>
</table>

${/^https?:\/\//i.test(video.searchedUrl)
  ? `<p>${emoji()} <b>YOUTUBE LINK</b></p>
<p><code>${esc(video.searchedUrl)}</code></p>`
  : ''}

<footer>${emoji()} ${esc(video.title)} • ${emoji()} ${esc(video.format.toUpperCase())} • ${emoji()} READY TO PLAY</footer>`
}

function errorHtml(
  rich,
  prefix,
  error
) {
  const emoji =
    createPremiumEmojiDeck(rich)

  return `
<h2>${emoji()} PLAY VIDEO GAGAL</h2>

<table bordered striped>
<tr>
  <th>${emoji()} Format</th>
  <td><code>${esc(prefix)}playvideo nama video</code></td>
</tr>
<tr>
  <th>${emoji()} Error</th>
  <td><code>${esc(errText(error))}</code></td>
</tr>
</table>

<p>${emoji()} Coba gunakan judul video atau nama artis yang lebih lengkap.</p>

<footer>${emoji()} PLAY VIDEO • SEARCH FAILED</footer>`
}

export async function run({
  rawArgs,
  prefix,
  rich
}) {
  const query =
    clean(rawArgs)

  if (!query) {
    return rich.reply(
      helpHtml(
        rich,
        prefix
      ),
      {
        title:
          'Play Video',
        description:
          'Cari dan putar video YouTube'
      }
    )
  }

  try {
    const video =
      await fetchVideo(
        query
      )

    const replyMarkup =
      buildKeyboard(
        rich,
        video
      )

    return rich.reply(
      resultHtml(
        rich,
        query,
        video
      ),
      {
        title:
          video.title,
        description:
          `${video.format.toUpperCase()} • YouTube Video`,
        ...(replyMarkup
          ? {
              replyMarkup
            }
          : {})
      }
    )
  } catch (error) {
    console.error(
      '[PLAY VIDEO ERROR]',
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
          'Play Video Gagal',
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
      'playvideo',
      'playvid',
      'playyt',
      'playyoutube'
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
