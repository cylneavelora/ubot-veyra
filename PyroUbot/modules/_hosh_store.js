import {guard,say,text,transact,who} from './_hosh_core.js'
export const meta={hidden:true,emoji:'premium'}
const brief=(p)=>`${p.id} | ${p.name} | Rp${p.price} | stok ${p.stock} | ${p.description||'-'}`
export function runStore(c,k){return guard(c,async()=>{
 const t=text(c), user=who(c)
 const out=transact(db=>{
 db.catalog[user]||={products:[],orders:[],seq:0};const shop=db.catalog[user], parts=t.split('|').map(x=>x.trim());const num=Number(parts[0]||t)
 const find=()=>shop.products.find(p=>p.id===num)
 if(k==='store'||k==='products'||k==='list')return shop.products.length?'🛒 Katalog pribadi (tanpa pembayaran otomatis):\n'+shop.products.map(brief).join('\n'):'Katalog kosong. Tambah: .addlist Nama|Harga|Stok|Deskripsi'
 if(k==='addlist'||k==='uplist'){const [name,price,stock,description='']=parts;if(!name||name.length>70||!Number.isSafeInteger(Number(price))||Number(price)<0||!Number.isSafeInteger(Number(stock))||Number(stock)<0||Number(stock)>1e6)throw Error('Contoh: .addlist Buku|25000|4|Buku asli');let p={id:++shop.seq,name,price:Number(price),stock:Number(stock),description:description.slice(0,180)};shop.products.push(p);return 'Produk disimpan: '+brief(p)}
 if(k==='dellist'){const before=shop.products.length;shop.products=shop.products.filter(p=>p.id!==num);return before!==shop.products.length?'Produk #'+num+' dihapus.':'Produk tidak ditemukan.'}
 if(k==='productinfo'){const p=find();if(!p)throw Error('Contoh: .productinfo 1');return brief(p)}
 if(k==='stock'){let p=find();if(!p)throw Error('Contoh: .stock 1|10');if(parts.length===1)return brief(p);const n=Number(parts[1]);if(!Number.isSafeInteger(n)||n<0||n>1e6)throw Error('Stok tidak valid');p.stock=n;return 'Stok baru: '+brief(p)}
 if(k==='order'){if(parts.length<2||!Number.isSafeInteger(num))throw Error('Contoh: .order 1|2 (id|jumlah)');let p=find(),qty=Number(parts[1]);if(!p)throw Error('Produk tidak ditemukan');if(!Number.isSafeInteger(qty)||qty<1||qty>100)throw Error('Jumlah 1–100');if(p.stock<qty)throw Error('Stok tidak cukup');p.stock-=qty;let o={id:'O'+(++shop.seq),product:p.name,qty,amount:p.price*qty,status:'pending',created:new Date().toISOString()};shop.orders.push(o);return `Order dicatat: ${o.id}\n${o.product} x${qty} = Rp${o.amount}\nStatus: pending (BELUM DIBAYAR). Tidak ada tagihan otomatis.`}
 if(k==='myorder'){return shop.orders.length?shop.orders.slice(-15).map(o=>`${o.id} ${o.product} x${o.qty} Rp${o.amount} [${o.status}]`).join('\n'):'Belum ada pesanan.'}
 if(k==='cancelorder'||k==='cancelproses'){const o=shop.orders.find(v=>v.id===t.toUpperCase());if(!o)throw Error('Contoh: .cancelorder O2');if(o.status!=='pending')throw Error('Pesanan sudah diproses');o.status='cancelled';const p=shop.products.find(x=>x.name===o.product);if(p)p.stock+=o.qty;return o.id+' dibatalkan, stok dikembalikan.'}
 if(k==='confirmorder'||k==='proses'||k==='setproses'){const o=shop.orders.find(v=>v.id===t.toUpperCase());if(!o)throw Error('Contoh: .confirmorder O2');if(o.status!=='pending')throw Error('Hanya order pending dapat dikonfirmasi');o.status='processing';return o.id+' ditandai proses. Pembayaran tidak diverifikasi otomatis.'}
 if(k==='setdone'||k==='done'){const o=shop.orders.find(v=>v.id===t.toUpperCase());if(!o)throw Error('Contoh: .setdone O2');if(o.status!=='processing')throw Error('Konfirmasi proses dahulu');o.status='done';return o.id+' selesai.'}
 if(k==='payment')return 'Pembayaran otomatis tidak tersedia di port Telegram. Periksa pembayaran secara manual. Jangan gunakan .simulatepay untuk transaksi sungguhan.'
 if(k==='importstock'){const rows=t.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,20);if(!rows.length)throw Error('Format: Nama|Harga|Stok pada setiap baris (maks 20).');let added=0;for(const row of rows){const [name,p,s]=row.split('|').map(x=>x.trim());if(name&&name.length<70&&Number.isSafeInteger(Number(p))&&Number(p)>=0&&Number.isSafeInteger(Number(s))&&Number(s)>=0){shop.products.push({id:++shop.seq,name,price:Number(p),stock:Number(s),description:''});added++}}if(!added)throw Error('Tidak ada baris valid');return 'Berhasil impor '+added+' produk.'}
 if(k==='simulatepay')return 'Mode simulasi pembayaran dimatikan agar tidak disalahartikan sebagai pembayaran nyata.'
 throw Error('Perintah toko tidak didukung')
 });return say(c,out)
})}
