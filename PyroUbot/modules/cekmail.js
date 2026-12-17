import { checkMail } from './_meymell_mail.js'
export const meta = { title:'Cek Mail', description:'Periksa inbox email sementara milik akunmu.', category:'Tools', usage:'{prefix}cekmail <email>', emoji:'mail' }
export default function register({registry}) {
  if (registry.get('cekmail')) return
  registry.register(['cekmail'], checkMail, { primary:'cekmail', ...meta })
}
