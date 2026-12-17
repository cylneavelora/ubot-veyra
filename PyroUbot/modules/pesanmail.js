import { readMail } from './_meymell_mail.js'
export const meta = { title:'Pesan Mail', description:'Baca pesan tempmail dari ID.', category:'Tools', usage:'{prefix}pesanmail <ID>', emoji:'mail' }
export default function register({registry}) {
  if (registry.get('pesanmail')) return
  registry.register(['pesanmail'], readMail, { primary:'pesanmail', ...meta })
}
