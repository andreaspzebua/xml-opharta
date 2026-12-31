# Membangun satu file index.html (CSS, isi, konfigurasi, skrip, font, dan gambar disisipkan).
# Pemakaian: python3 build.py [keluaran]   (default: dist/index.html)
import base64, json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
P = lambda *a: os.path.join(here, *a)
rd = lambda n: open(P(n), encoding='utf-8').read()
b64 = lambda n: base64.b64encode(open(P(n), 'rb').read()).decode()
args = [x for x in sys.argv[1:] if not x.startswith('--')]
out = args[0] if args else P('dist', 'index.html')
# --tanpa-csp: untuk pratinjau Artifact Claude (runtime pratinjau menyisipkan skripnya sendiri)
CSP = '' if '--tanpa-csp' in sys.argv else '''<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' https://tally.so; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com; img-src data: https://tally.so https://taxyapper.goatcounter.com/count; frame-src https://tally.so; connect-src 'self'; form-action 'none'; base-uri 'none'; object-src 'none'">'''

c = rd('config.js')
countries = rd('countries.json') if os.path.exists(P('countries.json')) else open('/tmp/scr/countries.js').read()
c += "\n/* Daftar negara (kode ISO-3, nama persis sesuai referensi 'Country Code' Coretax). Nama negara yang ditulis ke XML. */\nwindow.HARTA_CONFIG.countries = " + countries.strip() + ";\n"

fonts = f"""@font-face{{font-family:'Satoshi';src:url(data:font/woff2;base64,{b64('assets/Satoshi-Bold.woff2')}) format('woff2');font-weight:600 700;font-display:swap}}
@font-face{{font-family:'Satoshi';src:url(data:font/woff2;base64,{b64('assets/Satoshi-Black.woff2')}) format('woff2');font-weight:800 900;font-display:swap}}"""
favicon = "data:image/svg+xml," + "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230E5E5A'/%3E%3Crect x='12' y='12' width='40' height='40' rx='10' fill='%23FF8A65' transform='rotate(-4 32 32)'/%3E%3Cpath d='M22 26h20M22 33h20M22 40h12' stroke='%232B1A12' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E"
body = rd('body.html').replace('__MASCOT__', 'data:image/webp;base64,' + b64('assets/taxyapper.webp'))

html = f'''<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{CSP}
<title>Generator XML Daftar Harta – SPT Tahunan OP (Coretax) · taxyapper</title>
<meta name="description" content="Alat bantu gratis dari taxyapper untuk mengisi daftar harta Lampiran L-1 SPT Tahunan Orang Pribadi dan menghasilkan file XML yang siap diunggah ke Coretax. Bisa lewat formulir atau satu file Excel versi taxyapper.">
<meta name="claude:search" content="Alat bantu taxyapper berbasis browser untuk mengisi daftar harta Lampiran L-1 SPT Tahunan Orang Pribadi dan membuat file XML impor Coretax. Menu Generator, Excel taxyapper (satu file Excel bertab per jenis harta, diunggah menjadi beberapa XML), Update Template, Panduan, dan Hubungi saya. Tampilan teal, koral, dan krem seperti taxyapper.my.id.">
<link rel="canonical" href="https://xmlhartaop.taxyapper.my.id/">
<meta property="og:title" content="Generator XML Daftar Harta SPT Tahunan OP">
<meta property="og:description" content="Isi daftar harta lewat formulir atau satu Excel versi taxyapper, unduh XML siap unggah ke Coretax.">
<meta property="og:url" content="https://xmlhartaop.taxyapper.my.id/">
<meta property="og:type" content="website">
<meta name="theme-color" content="#0E5E5A">
<link rel="icon" href="{favicon}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Mono:wght@400;700&family=Atkinson+Hyperlegible+Next:wght@400;500;700;800&family=Plus+Jakarta+Sans:wght@400;700&display=swap">
<style>
{fonts}
{rd('style.css')}
</style>
</head>
<body>
{body}
<script id="harta-config">
{c}
</script>
<script>
{rd('app.js')}
</script>
</body>
</html>
'''
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf-8').write(html)
print('ditulis', out, len(html))
