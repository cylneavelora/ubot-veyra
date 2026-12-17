import assert from 'node:assert/strict'
import { startGuestInvocation, getGuestInvocation, finishGuestInvocation } from '../PyroUbot/core/guest-bridge.js'

const p = startGuestInvocation(123456789, -1007654321, 'ubrichguest:123456789:abc')
const text = `@examplebot #gb_${p.nonce}`
assert.equal(getGuestInvocation(text, 888, -1007654321), null, 'owner guard')
assert.equal(getGuestInvocation(text, 123456789, -100123), null, 'chat guard')
const found = getGuestInvocation(text, 123456789, -1007654321)
assert.equal(found?.query, 'ubrichguest:123456789:abc')
assert.equal(getGuestInvocation(text, 123456789, -1007654321), null, 'single claim')
assert.equal(finishGuestInvocation(p.nonce, null, {ok:true}), true)
assert.deepEqual(await p.promise, {ok:true})
assert.equal(finishGuestInvocation(p.nonce), false)

const q = startGuestInvocation(12, -987, 'ubrichguest:12:ref')
const error = new Error('TELEGRAM_DENIED')
q.cancel(error)
await assert.rejects(q.promise, /TELEGRAM_DENIED/)
console.log('guest bridge regression tests: OK')
