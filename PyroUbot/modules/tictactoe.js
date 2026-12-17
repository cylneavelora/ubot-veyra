import { esc, richNotice } from './_richkit.js'

export const meta = {
  title: 'Tic Tac Toe',
  description: 'Game Tic Tac Toe sederhana melawan bot.',
  usage: '{prefix}tictactoe [1-9] • {prefix}ttt [1-9]',
  category: 'Game',
  emoji: 'game'
}

const games = new Map()
const wins = [
  [0,1,2], [3,4,5], [6,7,8],
  [0,3,6], [1,4,7], [2,5,8],
  [0,4,8], [2,4,6]
]

function key(msg, self) {
  return `${msg.chat.id}:${self.id}`
}

function winner(board) {
  for (const [a,b,c] of wins) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a]
  }
  return board.every(Boolean) ? 'draw' : null
}

function boardHtml(board, rich) {
  const cell = (value, i) => {
    if (value === 'X') return rich.emoji('cancel')
    if (value === 'O') return rich.emoji('check')
    return `<code>${i + 1}</code>`
  }

  return `
<table bordered striped>
<tr><td>${cell(board[0],0)}</td><td>${cell(board[1],1)}</td><td>${cell(board[2],2)}</td></tr>
<tr><td>${cell(board[3],3)}</td><td>${cell(board[4],4)}</td><td>${cell(board[5],5)}</td></tr>
<tr><td>${cell(board[6],6)}</td><td>${cell(board[7],7)}</td><td>${cell(board[8],8)}</td></tr>
</table>`
}

async function show(rich, board, status, prefix) {
  return rich.reply(`
<h2>${rich.emoji('game')} TIC TAC TOE</h2>
${boardHtml(board, rich)}
<table bordered striped>
<tr><th>${rich.emoji('status')} Status</th><td><b>${esc(status)}</b></td></tr>
<tr><th>${rich.emoji('cancel')} Anda</th><td><b>X</b></td></tr>
<tr><th>${rich.emoji('check')} Bot</th><td><b>O</b></td></tr>
<tr><th>${rich.emoji('code')} Move</th><td><code>${esc(prefix)}tictactoe 1-9</code></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} Jalankan command tanpa angka untuk membuat game baru.</blockquote>`, {
    title: 'Tic Tac Toe',
    description: status
  })
}

export default function register({ registry }) {
  registry.register(['tictactoe', 'ttt'], async ({ msg, self, args, prefix, rich }) => {
    const gameKey = key(msg, self)
    const input = Number(args?.[0] || 0)

    if (!input) {
      const board = Array(9).fill('')
      games.set(gameKey, board)
      return show(rich, board, 'GAME BARU', prefix)
    }

    const board = games.get(gameKey)
    if (!board) {
      return richNotice(rich, {
        title: 'GAME BELUM ADA',
        icon: 'warning',
        rows: [
          ['code', 'Mulai', `<code>${esc(prefix)}tictactoe</code>`]
        ]
      })
    }

    const index = input - 1
    if (index < 0 || index > 8 || board[index]) {
      return show(rich, board, 'MOVE TIDAK VALID', prefix)
    }

    board[index] = 'X'
    let result = winner(board)

    if (!result) {
      const empty = board
        .map((value, i) => value ? -1 : i)
        .filter((i) => i >= 0)
      const botMove = empty[Math.floor(Math.random() * empty.length)]
      if (botMove !== undefined) board[botMove] = 'O'
      result = winner(board)
    }

    if (result) {
      games.delete(gameKey)
      const status = result === 'X'
        ? 'ANDA MENANG'
        : result === 'O'
          ? 'BOT MENANG'
          : 'HASIL SERI'
      return show(rich, board, status, prefix)
    }

    games.set(gameKey, board)
    return show(rich, board, 'GILIRAN ANDA', prefix)
  }, {
    description: 'Tic Tac Toe melawan bot.',
    usage: '{prefix}tictactoe [1-9]',
    emoji: 'game'
  })
}
