// Mode demo: kalau AI belum diatur, kita buat "jawaban AI" palsu dari kata kunci.
// Bentuknya sama persis dengan output AI (lihat server/generate-ui.js),
// jadi kamu bisa lihat cara kerja Generative UI tanpa API key.
const themes = ['violet', 'emerald', 'amber', 'sky', 'rose']

export function demoSpec(prompt) {
  const p = prompt.toLowerCase()
  const topic =
    prompt
      .trim()
      .replace(/^(buat(kan)?|bikin|create|make)\s+/i, '')
      .replace(/^(landing page|website|halaman( aplikasi)?|web)\s+/i, '')
      .replace(/\s+dengan .*$/i, '') || 'Produk kamu'
  const theme = /kopi|coffee|makan|food/.test(p)
    ? 'amber'
    : /hijau|eco|tani|health|sehat/.test(p)
      ? 'emerald'
      : /trading|crypto|saham|finance|uang/.test(p)
        ? 'sky'
        : themes[prompt.length % themes.length]

  const blocks = [
    { type: 'hero', heading: cap(topic), text: 'Dibuat otomatis dari prompt kamu. Ganti ke AI asli lewat file .env.', items: [] },
    {
      type: 'stats',
      heading: 'Dalam angka',
      text: '',
      items: [
        { label: 'Pengguna', value: '12.400', description: '' },
        { label: 'Kepuasan', value: '98%', description: '' },
        { label: 'Kota', value: '27', description: '' },
      ],
    },
    {
      type: 'features',
      heading: 'Kenapa memilih kami',
      text: 'Tiga alasan utama.',
      items: [
        { label: 'Cepat', value: '⚡', description: 'Semua serba instan dan ringan.' },
        { label: 'Aman', value: '🛡️', description: 'Data kamu terlindungi.' },
        { label: 'Gratis mulai', value: '🎁', description: 'Coba tanpa biaya.' },
      ],
    },
  ]
  if (/harga|price|paket|jual|toko|shop|bisnis/.test(p)) {
    blocks.push({
      type: 'pricing',
      heading: 'Pilih paket',
      text: '',
      items: [
        { label: 'Basic', value: 'Rp0', description: 'Untuk mencoba' },
        { label: 'Pro', value: 'Rp49rb', description: 'Paling populer' },
        { label: 'Bisnis', value: 'Rp149rb', description: 'Untuk tim' },
      ],
    })
  }
  blocks.push({ type: 'testimonial', heading: '“Tampilannya keren dan gampang dipakai.”', text: 'Pengguna puas', items: [] })
  blocks.push({ type: 'cta', heading: 'Siap mulai?', text: 'Gabung sekarang, gratis.', items: [] })
  return { title: cap(topic), theme, blocks }
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
