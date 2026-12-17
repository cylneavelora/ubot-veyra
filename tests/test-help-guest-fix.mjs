import assert from 'node:assert/strict'
import { parseUserbotCommand } from '../PyroUbot/core/helpers/_cmd.js'
import { startGuestInvocation, getGuestInvocation, finishGuestInvocation } from '../PyroUbot/core/guest-bridge.js'

// Help HARUS mengikuti prefix yang di-set user.
// Hanya mode tanpa prefix (prefixes berisi '') yang boleh memicu command tanpa awalan.
assert.equal(parseUserbotCommand('help', ['.']), null, 'help tanpa prefix harus ditolak jika prefix di-set')
assert.equal(parseUserbotCommand('HELP', ['.']), null, 'HELP tanpa prefix harus ditolak')
assert.equal(parseUserbotCommand('help extra', ['.']), null, 'help + args tanpa prefix harus ditolak')
assert.equal(parseUserbotCommand('.help', ['.'])?.command, 'help', '.help dengan prefix aktif')
assert.equal(parseUserbotCommand('/help', ['/'])?.command, 'help', '/help dengan prefix /')
assert.equal(parseUserbotCommand('.help', ['!']), null, '.help ditolak jika prefix user adalah !')
assert.equal(parseUserbotCommand('!help', ['!'])?.command, 'help', '!help dengan prefix !')
assert.equal(parseUserbotCommand('/help', ['.']), null, '/help ditolak jika prefix user adalah .')

// Mode tanpa prefix (setprefix "") — semua command termasuk help boleh tanpa awalan
assert.equal(parseUserbotCommand('help', [''])?.command, 'help', 'help tanpa awalan saat mode no-prefix')
assert.equal(parseUserbotCommand('status', [''])?.command, 'status', 'command lain juga tanpa awalan saat no-prefix')
assert.equal(parseUserbotCommand('help me', [''])?.rawArgs, 'me')

// Prefix normal
assert.equal(parseUserbotCommand('status', ['.']), null, 'other commands must require prefix')
assert.equal(parseUserbotCommand('.status', ['.'])?.command, 'status')
assert.equal(parseUserbotCommand('helpful', ['.']), null)

// Multiple prefixes
assert.equal(parseUserbotCommand('.help', ['.', '/'])?.command, 'help')
assert.equal(parseUserbotCommand('/help', ['.', '/'])?.command, 'help')
assert.equal(parseUserbotCommand('help', ['.', '/']), null, 'help tanpa prefix tetap ditolak meski multi-prefix')

const privateCall = startGuestInvocation(1111, 9999, 'ubrichguest:1111:test')
const guestText = `@test_bot #gb_${privateCall.nonce}`
assert.equal(getGuestInvocation(guestText, 1111, 3333), null, 'strict group binding')
assert.equal(getGuestInvocation(guestText, 2222, 3333, { guestPrivateChat: true }), null, 'owner binding')
const value = getGuestInvocation(guestText, 1111, 3333, { guestPrivateChat: true })
assert.equal(value?.query, 'ubrichguest:1111:test', 'virtual guest private chat')
finishGuestInvocation(privateCall.nonce)
await privateCall.promise

const rejected = startGuestInvocation(12, 34, 'ubrichguest:12:test')
rejected.cancel(new Error('TRIGGER_SEND_FAILED'))
await assert.rejects(rejected.promise, /TRIGGER_SEND_FAILED/)
console.log('help / guest regression tests: OK')
