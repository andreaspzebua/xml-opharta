(function () {
  "use strict";
  let CFG = window.HARTA_CONFIG;
  const STORE_KEY = "generator-xml-harta-v1";

  /* ---------------- util ---------------- */
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const xmlEsc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  const norm = (s) => String(s ?? "").toLowerCase().replace(/\*/g, "").replace(/[^a-z0-9]/g, "");
  const rupiah = (v) => (v === "" || v == null || isNaN(+v)) ? "" : Number(v).toLocaleString("id-ID");
  const uid = () => Math.random().toString(36).slice(2, 10);
  const digits = (s) => String(s ?? "").replace(/\D/g, "");
  const catById = (id) => CFG.categories.find((c) => c.id === id);
  let countrySet, countryByLower, iso3;
  function indexCountries() {
    const list = CFG.countries || [];
    countrySet = new Set(list.map((c) => c[1]));
    countryByLower = new Map(list.map((c) => [c[1].toLowerCase(), c[1]]));
    iso3 = new Map(list.map((c) => [c[0].toLowerCase(), c[1]]));
  }

  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2600);
  }

  /* angka dalam notasi ilmiah (mis. 3.37404170887E+15) -> string digit utuh */
  function expandE(s) {
    s = String(s).trim();
    const m = s.match(/^([+-]?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/);
    if (!m) return s;
    const intp = m[2], frac = m[3] || "", exp = parseInt(m[4], 10);
    let all = intp + frac, point = intp.length + exp;
    if (point <= 0) return "0";
    if (point >= all.length) return m[1] + all + "0".repeat(point - all.length);
    return m[1] + all.slice(0, point);
  }

  /* ---------------- state ---------------- */
  let state = { profile: { tin: "", year: String(new Date().getFullYear() - 1), name: "" }, data: {}, active: null };
  function ensureData() {
    CFG.categories.forEach((c) => { if (!Array.isArray(state.data[c.id])) state.data[c.id] = []; });
    if (!catById(state.active)) state.active = CFG.categories[0].id;
  }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage tidak tersedia */ } }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (s && s.data) state = Object.assign(state, s);
    } catch (e) { /* abaikan */ }
    ensureData();
  }

  /* ---------------- normalisasi nilai ---------------- */
  function parseMoney(raw, isNum) {
    if (raw == null) return "";
    let s = String(raw).trim();
    if (s === "") return "";
    if (isNum || /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(s) && !/^\d{1,3}(\.\d{3})+$/.test(s)) {
      if (/[eE]/.test(s)) s = expandE(s);
      const n = Number(s); if (!isNaN(n)) return String(Math.round(n));
    }
    s = s.replace(/rp\.?/i, "").replace(/\s/g, "");
    const neg = /^-|^\(.*\)$/.test(s);
    const lastDot = s.lastIndexOf("."), lastCom = s.lastIndexOf(",");
    let dec = -1;
    if (lastDot > -1 && lastCom > -1) dec = Math.max(lastDot, lastCom);
    else if (lastCom > -1 && !/,\d{3}$/.test(s)) dec = lastCom;
    else if (lastDot > -1 && !/\.\d{3}$/.test(s)) dec = lastDot;
    let intPart = dec > -1 ? s.slice(0, dec) : s, fracPart = dec > -1 ? s.slice(dec + 1) : "";
    intPart = digits(intPart); fracPart = digits(fracPart);
    if (intPart === "" && fracPart === "") return String(raw).trim();
    let n = Number(intPart || "0") + (fracPart ? Number("0." + fracPart) : 0);
    n = Math.round(n);
    return String(neg ? -n : n);
  }
  function normalizeValue(f, raw, isNum) {
    let s = raw == null ? "" : String(raw).trim();
    if (isNum && /[eE]/.test(s)) s = expandE(s);
    switch (f.type) {
      case "code": {
        if (s === "") return "";
        const d = s.match(/^\d{3,4}/);
        if (d) return d[0].padStart(4, "0");
        return s;
      }
      case "year": {
        if (s === "") return "";
        const d = digits(s.split(/[.,]/)[0]);
        return d || s;
      }
      case "money": return parseMoney(s, isNum);
      case "tin": {
        if (s === "") return "";
        if (isNum) { const d = digits(s.split(".")[0]); return d.length < 16 && d.length >= 14 ? d.padStart(16, "0") : d; }
        const d = s.replace(/[\s.\-]/g, "");
        return /^\d+$/.test(d) ? d : s;
      }
      case "country": {
        if (s === "") return "";
        const l = s.toLowerCase();
        if (countryByLower.has(l)) return countryByLower.get(l);
        if (iso3.has(l)) return iso3.get(l);
        if (l === "id" || l === "indonesia" || l === "ri") return "Indonesia";
        return s;
      }
      case "select": {
        if (s === "") return "";
        const l = s.toLowerCase();
        const o = f.options.find((o) => o.code.toLowerCase() === l || o.label.toLowerCase() === l || norm(o.label) === norm(s));
        if (o) return o.code;
        if (f.key === "OwnershipType") { if (/sendiri|pribadi|wp/.test(l)) return "TAXPAYER"; if (/lain/.test(l)) return "OTHER"; }
        if (f.key === "SourceOfOwnership") {
          const map = { utang: "Debt", hutang: "Debt", kredit: "Debt", kpr: "Debt", hadiah: "Gift", hibah: "Grant", warisan: "Inheritance", lain: "Other sources", sendiri: "Own Income" };
          for (const k in map) if (l.includes(k)) return map[k];
        }
        return s;
      }
      case "remarks": {
        if (s === "" || /^(kosong|-|tidak|bukan)/i.test(s)) return "";
        if (/^\d{1,2}$/.test(s)) return s.padStart(2, "0");
        if (/investasi/i.test(s)) return "02";
        if (/pps/i.test(s)) return "01";
        return s;
      }
      default: return s;
    }
  }

  /* ---------------- validasi ---------------- */
  function validateProfile() {
    const e = {};
    if (!/^\d{16}$/.test(state.profile.tin)) e.tin = state.profile.tin ? "NIK/NPWP harus 16 digit angka." : "Wajib diisi.";
    if (!/^\d{4}$/.test(state.profile.year)) e.year = "Isi 4 digit tahun, mis. 2025.";
    return e;
  }
  function validateRow(cat, row) {
    const errors = {}, warnings = {};
    const ty = parseInt(state.profile.year, 10);
    cat.fields.forEach((f) => {
      const v = row[f.key] == null ? "" : String(row[f.key]);
      if (v === "") { if (f.required) errors[f.key] = "Wajib diisi."; return; }
      switch (f.type) {
        case "code": if (!cat.codes.some((c) => c.code === v)) errors[f.key] = `Kode "${v}" tidak dikenal untuk kelompok ini.`; break;
        case "year": {
          if (!/^\d{4}$/.test(v)) errors[f.key] = "Isi 4 digit tahun.";
          else if (+v < 1900) errors[f.key] = "Tahun tidak wajar.";
          else if (ty && +v > ty) errors[f.key] = `Tidak boleh melebihi tahun pajak (${ty}).`;
          break;
        }
        case "money": {
          if (!/^-?\d+$/.test(v)) errors[f.key] = "Isi dengan angka.";
          else if (+v < 0) errors[f.key] = "Tidak boleh negatif.";
          else if (+v === 0) warnings[f.key] = "Nilainya 0 – pastikan sudah benar.";
          break;
        }
        case "tin": {
          if (!/^\d{16}$/.test(v)) {
            const domestic = !("Country" in row) || row.Country === "Indonesia";
            if (f.soft && !domestic) { if (!/^[A-Za-z0-9\-\/. ]+$/.test(v)) warnings[f.key] = "Periksa kembali format TIN."; }
            else if (f.soft) warnings[f.key] = "NIK/NPWP dalam negeri biasanya 16 digit angka.";
            else errors[f.key] = "Harus 16 digit angka.";
          }
          break;
        }
        case "country": if (!countrySet.has(v)) errors[f.key] = `Negara "${v}" tidak ada di daftar referensi Coretax.`; break;
        case "select": if (!f.options.some((o) => o.code === v)) errors[f.key] = `Pilihan "${v}" tidak valid.`; break;
        case "remarks": if (!CFG.remarks.some((r) => r.code === v)) errors[f.key] = "Isi 01, 02, atau kosongkan."; break;
      }
    });
    // aturan khusus: kepemilikan atas nama sendiri
    if (row.OwnershipType === "TAXPAYER" && row.OwnershipTIN && state.profile.tin && row.OwnershipTIN !== state.profile.tin && !errors.OwnershipTIN)
      warnings.OwnershipTIN = "Dipilih 'atas nama sendiri', tetapi NIK/NPWP pemilik berbeda dengan NPWP Anda.";
    return { errors, warnings };
  }
  function catStatus(cat) {
    let err = 0, warn = 0;
    state.data[cat.id].forEach((r) => { const v = validateRow(cat, r); if (Object.keys(v.errors).length) err++; else if (Object.keys(v.warnings).length) warn++; });
    return { err, warn };
  }

  /* ---------------- XML ---------------- */
  function buildXml(cat) {
    const nl = "\r\n";
    let s = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + nl;
    s += `<${cat.root} xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` + nl;
    s += `\t<TIN>${xmlEsc(state.profile.tin)}</TIN>` + nl;
    s += `\t<TaxPeriodYear>${xmlEsc(state.profile.year)}</TaxPeriodYear>` + nl;
    s += `\t<${cat.list}>` + nl;
    state.data[cat.id].forEach((r) => {
      s += "\t\t<List>" + nl;
      cat.fields.forEach((f) => {
        const v = r[f.key] == null ? "" : String(r[f.key]).trim();
        if (v === "" && f.omitIfEmpty) return;
        s += `\t\t\t<${f.key}>${xmlEsc(v)}</${f.key}>` + nl;
      });
      s += "\t\t</List>" + nl;
    });
    s += `\t</${cat.list}>` + nl + `</${cat.root}>`;
    return s;
  }
  function parseXmlText(text, fileName) {
    const doc = new DOMParser().parseFromString(text.replace(/^﻿/, ""), "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("File XML rusak / tidak bisa dibaca.");
    const root = doc.documentElement;
    const cat = CFG.categories.find((c) => c.root === root.localName) ||
      CFG.categories.find((c) => root.getElementsByTagName(c.list).length);
    if (!cat) throw new Error(`Jenis XML "${root.localName}" tidak dikenal.`);
    const pick = (el, name) => { const n = el.getElementsByTagName(name)[0]; return n ? n.textContent : ""; };
    const profile = { tin: pick(root, "TIN").trim(), year: (pick(root, "TaxPeriodYear") || pick(root, "TaxYear")).trim() };
    const listEl = root.getElementsByTagName(cat.list)[0] || root;
    const rows = [];
    Array.from(listEl.children).filter((e) => e.localName === "List").forEach((li) => {
      const r = { _id: uid() };
      cat.fields.forEach((f) => {
        let el = Array.from(li.children).find((e) => e.localName === f.key);
        if (!el && f.aliases) el = Array.from(li.children).find((e) => f.aliases.some((a) => norm(a) === norm(e.localName)));
        r[f.key] = normalizeValue(f, el ? el.textContent : "", false);
      });
      rows.push(r);
    });
    return [{ cat, rows, profile, source: fileName }];
  }

  /* ---------------- ZIP (baca & tulis, tanpa pustaka luar) ---------------- */
  async function unzip(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("Bukan file .xlsx yang valid (jika .xls lama, simpan ulang sebagai .xlsx).");
    const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
    const files = {}; const td = new TextDecoder();
    for (let i = 0; i < count; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const lo = dv.getUint32(p + 42, true);
      const name = td.decode(u8.subarray(p + 46, p + 46 + nlen));
      const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
      files[name] = { method, data: u8.subarray(ds, ds + csize) };
      p += 46 + nlen + elen + clen;
    }
    return {
      names: Object.keys(files),
      async text(name) {
        const f = files[name]; if (!f) return null;
        if (f.method === 0) return td.decode(f.data);
        if (f.method !== 8) throw new Error("Metode kompresi tidak didukung.");
        if (typeof DecompressionStream === "undefined") throw new Error("Browser terlalu lama untuk membaca Excel. Gunakan Chrome/Edge/Firefox/Safari terbaru.");
        const stream = new Blob([f.data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        return await new Response(stream).text();
      }
    };
  }
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zip(files) { // files: [{name, text}]
    const te = new TextEncoder(), parts = [], central = []; let offset = 0;
    const d = new Date(), dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    files.forEach((f) => {
      const name = te.encode(f.name), data = typeof f.text === "string" ? te.encode(f.text) : f.text, crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + data.length;
    });
    const csize = central.reduce((a, b) => a + b.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, csize, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: "application/zip" });
  }

  /* ---------------- Excel (.xlsx) ---------------- */
  const byTag = (el, tag) => el.getElementsByTagNameNS("*", tag);
  function colIndex(ref) { const m = /^([A-Z]+)/.exec(ref || ""); if (!m) return -1; let n = 0; for (const ch of m[1]) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; }
  async function readXlsx(buf) {
    const z = await unzip(buf), dp = new DOMParser();
    const parse = async (n) => { const t = await z.text(n); return t ? dp.parseFromString(t, "application/xml") : null; };
    const shared = [];
    const ss = await parse("xl/sharedStrings.xml");
    if (ss) Array.from(byTag(ss, "si")).forEach((si) => shared.push(Array.from(byTag(si, "t")).map((t) => t.textContent).join("")));
    const wb = await parse("xl/workbook.xml"), rels = await parse("xl/_rels/workbook.xml.rels");
    const relMap = {};
    if (rels) Array.from(byTag(rels, "Relationship")).forEach((r) => { relMap[r.getAttribute("Id")] = r.getAttribute("Target"); });
    const sheets = [];
    for (const sh of Array.from(byTag(wb, "sheet"))) {
      const rid = sh.getAttribute("r:id") || sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
      let target = relMap[rid] || ""; target = target.startsWith("/") ? target.slice(1) : "xl/" + target.replace(/^\.\//, "");
      const doc = await parse(target); if (!doc) continue;
      const rows = [];
      Array.from(byTag(doc, "row")).forEach((rowEl, ri) => {
        const rIdx = (parseInt(rowEl.getAttribute("r"), 10) || ri + 1) - 1; const arr = [];
        let ci = 0;
        Array.from(byTag(rowEl, "c")).forEach((c) => {
          const ref = c.getAttribute("r"); const idx = ref ? colIndex(ref) : ci; ci = idx + 1;
          const t = c.getAttribute("t"); const vEl = byTag(c, "v")[0];
          let v = "", num = false;
          if (t === "s") v = shared[parseInt(vEl?.textContent, 10)] ?? "";
          else if (t === "inlineStr") v = Array.from(byTag(c, "t")).map((x) => x.textContent).join("");
          else if (t === "str" || t === "e") v = vEl?.textContent ?? "";
          else if (t === "b") v = vEl?.textContent === "1" ? "TRUE" : "FALSE";
          else { v = vEl?.textContent ?? ""; num = v !== ""; }
          arr[idx] = { v, num };
        });
        rows[rIdx] = arr;
      });
      sheets.push({ name: sh.getAttribute("name"), rows });
    }
    return sheets;
  }
  /* Penulis .xlsx sederhana. sheets: [{name, rows:[[cell]], cols:[{w,s}], dv:[{sqref,list}], merges:[], hidden, freeze, tab}]
     cell: string | {v, s (indeks gaya), num} */
  const colName = (i) => { let s = ""; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const XLSX_STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts>' +
    '<fonts count="6"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="15"/><color rgb="FF0E5E5A"/><name val="Calibri"/></font><font><i/><sz val="9"/><color rgb="FF4D4440"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF2B1A12"/><name val="Calibri"/></font><font><u/><sz val="11"/><color rgb="FFC2410C"/><name val="Calibri"/></font></fonts>' +
    '<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0E5E5A"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1E6DC"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE3D6"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF5E8F8B"/></patternFill></fill></fills>' +
    '<borders count="2"><border/><border><left style="thin"><color rgb="FFD8C9BB"/></left><right style="thin"><color rgb="FFD8C9BB"/></right><top style="thin"><color rgb="FFD8C9BB"/></top><bottom style="thin"><color rgb="FFD8C9BB"/></bottom></border></borders>' +
    '<cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="11">' +
    '<xf xfId="0"/>' + // 0 biasa
    '<xf xfId="0" fontId="1" applyFont="1"/>' + // 1 judul
    '<xf xfId="0" fontId="2" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>' + // 2 petunjuk kolom
    '<xf xfId="0" fontId="3" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>' + // 3 judul kolom wajib
    '<xf xfId="0" numFmtId="49" applyNumberFormat="1"/>' + // 4 teks
    '<xf xfId="0" numFmtId="164" applyNumberFormat="1"/>' + // 5 rupiah
    '<xf xfId="0" fontId="4" applyFont="1"/>' + // 6 label tebal
    '<xf xfId="0" numFmtId="49" fillId="4" borderId="1" applyNumberFormat="1" applyFill="1" applyBorder="1"/>' + // 7 kotak isian
    '<xf xfId="0" fontId="3" fillId="5" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>' + // 8 judul kolom opsional
    '<xf xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>' + // 9 teks panjang
    '<xf xfId="0" fontId="4" numFmtId="164" fillId="3" borderId="1" applyFont="1" applyNumberFormat="1" applyFill="1" applyBorder="1"/>' + // 10 total tebal
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const xmlAttr = (v, max) => xmlEsc(String(v).slice(0, max)).replace(/"/g, "&quot;");
  function buildXlsx(sheets) {
    const cellXml = (ref, c) => {
      if (c == null || c === "") return "";
      if (typeof c !== "object") c = { v: c };
      const st = c.s ? ` s="${c.s}"` : "", v = c.v ?? "";
      if (c.f) return `<c r="${ref}"${st}><f>${xmlEsc(c.f)}</f>${v !== "" ? `<v>${v}</v>` : ""}</c>`;
      if (v === "") return c.s ? `<c r="${ref}"${st}/>` : "";
      if (c.num && /^-?\d+$/.test(String(v)) && String(v).length < 16) return `<c r="${ref}"${st}><v>${v}</v></c>`;
      return `<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
    };
    const ct = [], rels = [], sh = [], files = [];
    sheets.forEach((s, i) => {
      const n = i + 1;
      const cols = (s.cols || []).map((c, ci) => `<col min="${ci + 1}" max="${ci + 1}" width="${c.w || 14}" customWidth="1"${c.s ? ` style="${c.s}"` : ""}/>`).join("");
      const rows = (s.rows || []).map((r, ri) => {
        if (!r) return "";
        const cells = r.map((c, ci) => cellXml(colName(ci) + (ri + 1), c)).join("");
        const ht = s.heights && s.heights[ri] ? ` ht="${s.heights[ri]}" customHeight="1"` : "";
        return cells || ht ? `<row r="${ri + 1}"${ht}>${cells}</row>` : "";
      }).join("");
      const view = `<sheetViews><sheetView workbookViewId="0"${i === 0 ? ' tabSelected="1"' : ""}>${s.freeze ? `<pane ySplit="${s.freeze}" topLeftCell="A${s.freeze + 1}" activePane="bottomLeft" state="frozen"/>` : ""}</sheetView></sheetViews>`;
      const pr = s.tab ? `<sheetPr><tabColor rgb="${s.tab}"/></sheetPr>` : "";
      const merges = s.merges && s.merges.length ? `<mergeCells count="${s.merges.length}">${s.merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : "";
      const dv = s.dv && s.dv.length ? `<dataValidations count="${s.dv.length}">${s.dv.map((d) => { const pr = d.prompt ? ` promptTitle="${xmlAttr(d.title || "Petunjuk", 32)}" prompt="${xmlAttr(d.prompt, 250)}"` : ""; return d.list ? `<dataValidation type="list" errorStyle="information" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorTitle="Di luar daftar" error="Isian tidak ada di daftar pilihan. Pilih dari panah dropdown, atau biarkan bila memang benar."${pr} sqref="${d.sqref}"><formula1>${xmlEsc(d.list)}</formula1></dataValidation>` : `<dataValidation allowBlank="1" showInputMessage="1"${pr} sqref="${d.sqref}"/>`; }).join("")}</dataValidations>` : "";
      files.push({ name: `xl/worksheets/sheet${n}.xml`, text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${pr}${view}<sheetFormatPr defaultRowHeight="15"/>${cols ? `<cols>${cols}</cols>` : ""}<sheetData>${rows}</sheetData>${merges}${dv}</worksheet>` });
      ct.push(`<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
      rels.push(`<Relationship Id="rId${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/>`);
      sh.push(`<sheet name="${xmlEsc(s.name).replace(/"/g, "&quot;")}" sheetId="${n}"${s.hidden ? ' state="hidden"' : ""} r:id="rId${n}"/>`);
    });
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    files.unshift(
      { name: "[Content_Types].xml", text: `${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${ct.join("")}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
      { name: "_rels/.rels", text: `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: "xl/workbook.xml", text: `${H}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sh.join("")}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>` },
      { name: "xl/_rels/workbook.xml.rels", text: `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { name: "xl/styles.xml", text: XLSX_STYLES }
    );
    return new Blob([zip(files)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }
  /* Excel per kelompok dengan tata letak template Coretax (NPWP di B1, tahun di B2, judul kolom baris 3) */
  function xlsxBlob(cat, src = state) {
    const isNum = (f) => f.type === "money" || f.type === "year";
    const rows = [["NPWP*", { v: src.profile.tin, s: 4 }], ["TAHUN PAJAK*", { v: src.profile.year, num: true }], cat.fields.map((f) => f.excel)];
    (src.data[cat.id] || []).forEach((r) => rows.push(cat.fields.map((f) => ({ v: r[f.key] ?? "", num: isNum(f), s: isNum(f) ? 0 : 4 }))));
    return buildXlsx([{ name: "DATA", rows, cols: cat.fields.map(() => ({ w: 22 })) }]);
  }

  /* Excel versi DJP: satu file per kelompok (zip bila lebih dari satu) */
  async function djpDownload(withData) {
    const src = withData ? state : { profile: { tin: "", year: "" }, data: {} };
    const cats = withData ? CFG.categories.filter((c) => state.data[c.id].length) : CFG.categories;
    if (!cats.length) { toast("Belum ada data untuk disimpan."); return; }
    const name = (c) => `${c.fileName}${withData ? ` - ${state.profile.tin || "NPWP"} - ${state.profile.year}` : ""}.xlsx`;
    if (cats.length === 1) return download(xlsxBlob(cats[0], src), name(cats[0]));
    const files = [];
    for (const c of cats) files.push({ name: name(c), text: new Uint8Array(await xlsxBlob(c, src).arrayBuffer()) });
    download(zip(files), withData ? `Excel versi DJP - Daftar Harta - ${state.profile.tin || "NPWP"} - ${state.profile.year}.zip` : "Excel versi DJP - Daftar Harta (kosong).zip");
  }

  /* ---------------- Excel versi taxyapper: satu file, satu tab per kelompok harta ---------------- */
  const TPL_ID_SHEET = "MULAI", TPL_OLD_ID = ["MULAI", "IDENTITAS"], TPL_SUM_SHEET = "RINGKASAN";
  /* Versi template Excel taxyapper. Naikkan TPL_VERSI dan tambahkan catatan bila tata letak berubah. */
  const TPL_VERSI = "1.0";
  const TPL_LOG = [
    { v: "1.0", tgl: "31-12-2026", isi: ["Tab MULAI untuk NPWP, tahun pajak, nama, dan nomor versi template.", "Tab RINGKASAN: jumlah harta dan total nilai per jenis, terhitung otomatis, untuk mencocokkan dengan SPT.", "Tab 1 sampai 6 per jenis harta dengan dropdown jenis harta, negara, dan pilihan lain. Petunjuk kolom muncul saat sel dipilih.", "Negara boleh dikosongkan (dianggap Indonesia). Kendaraan atas nama sendiri: kepemilikan, NIK, dan nama pemilik diisi otomatis dari tab MULAI."] }
  ];
  /* Excel uji coba sebelum rilis 1.0: tab IDENTITAS tanpa nomor, atau nomor "2" di tab MULAI */
  const tplLabel = (v) => v === TPL_VERSI ? `v${v}` : "uji coba (sebelum v1.0)";
  const APP_LOG = [
    { v: "v1.0", tgl: "31-12-2026", isi: "Rilis pertama di xmlhartaop.taxyapper.my.id: formulir 6 jenis harta, impor Excel/XML dan hasil Ekspor Coretax, Excel versi taxyapper dan versi DJP, Update Template, keterangan keamanan data, dan tab Hubungi saya." }
  ];
  const sheetNameOf = (cat, i) => `${i + 1}. ${cat.short}`.slice(0, 31).replace(/[\\/?*[\]:]/g, "-");
  function catFromSheetName(name) {
    const n = norm(String(name).replace(/^\s*\d+\s*[.)\-]?\s*/, ""));
    if (!n) return null;
    return CFG.categories.find((c) => [c.short, c.label, c.id].some((x) => norm(x) === n)) || null;
  }
  const tplHeader = (f) => f.label + (f.required ? " *" : "");
  function tplHint(cat, f) {
    switch (f.type) {
      case "code": return `Pilih dari daftar. Mis. ${cat.codes[0].code} – ${cat.codes[0].label}`;
      case "select": { const d = f.options.find((o) => o.code === f.default && f.key === "OwnershipType"); return "Pilih: " + f.options.map((o) => o.label).join(" / ") + (d ? `. Kosong = ${d.label.toLowerCase()}` : ""); }
      case "country": return "Pilih negara. Kosong = Indonesia";
      case "year": return "4 digit, mis. 2020";
      case "money": return "Angka saja, tanpa Rp dan titik";
      case "tin": return "16 digit angka" + (f.autofill ? ". Kosong = NIK/NPWP di tab MULAI bila atas nama sendiri" : (f.help ? ". " + f.help.split(".")[0].replace(/^NIK\/NPWP 16 digit /, "") : ""));
      case "remarks": return "Kosongkan bila bukan harta PPS";
      default: return [f.autofill ? "Kosong = nama di tab MULAI bila atas nama sendiri" : "", f.example ? "Contoh: " + f.example : (f.help || "").split(".")[0]].filter(Boolean).join(". ");
    }
  }
  function templateBlob(withData, src = state) {
    const MAXR = 500, TEAL = "FF0E5E5A", KORAL = "FFFF8A65";
    // lembar REF: daftar pilihan untuk dropdown
    const ref = [], refCols = [];
    const addList = (title, values) => {
      const ci = refCols.length; refCols.push({ w: 34 });
      ref[0] = ref[0] || []; ref[0][ci] = { v: title, s: 6 };
      values.forEach((v, i) => { ref[i + 1] = ref[i + 1] || []; ref[i + 1][ci] = { v, s: 4 }; });
      return `REF!$${colName(ci)}$2:$${colName(ci)}$${values.length + 1}`;
    };
    const countryList = addList("Negara", (CFG.countries || []).map((c) => c[1]));
    const remarksList = addList("Keterangan PPS", CFG.remarks.filter((r) => r.code).map((r) => r.label));
    const codeText = (cat, code) => { const c = cat.codes.find((x) => x.code === code); return c ? `${c.code} – ${c.label}` : code; };
    const sheets = [];
    // lembar identitas + petunjuk
    const p = src.profile, idRows = [];
    idRows[0] = [{ v: "Daftar Harta SPT Tahunan Orang Pribadi – Excel versi taxyapper", s: 1 }];
    idRows[1] = [{ v: "Isi identitas di bawah, lalu isi tab bernomor 1 sampai 6 sesuai jenis harta. Tab yang dibiarkan kosong dilewati. Unggah file ini di aplikasi Generator XML Harta untuk mendapatkan satu XML per jenis harta.", s: 9 }];
    idRows[3] = [{ v: "NPWP", s: 6 }, { v: withData ? p.tin : "", s: 7 }, { v: "16 digit NIK/NPWP. Ketik sebagai teks agar angka tidak berubah.", s: 2 }];
    idRows[4] = [{ v: "Tahun Pajak", s: 6 }, { v: withData ? p.year : "", s: 7 }, { v: "Mis. 2025", s: 2 }];
    idRows[5] = [{ v: "Nama Wajib Pajak", s: 6 }, { v: withData ? (p.name || "") : "", s: 7 }, { v: "Dipakai untuk mengisi nama pemilik kendaraan atas nama sendiri.", s: 2 }];
    idRows[6] = [{ v: "Versi template", s: 6 }, { v: TPL_VERSI, s: 4 }, { v: `Jangan diubah. Versi ${TPL_VERSI}, ${TPL_LOG[0].tgl}. Template lama bisa diperbarui di tab Update Template.`, s: 2 }];
    const steps = [
      "CARA MENGISI",
      "1. Kolom bertanda * wajib diisi. Petunjuk kolom ada di baris abu-abu dan muncul saat sel dipilih.",
      "2. Jenis harta, Negara, dan pilihan lain dipilih dari dropdown: klik sel, lalu panah di kanannya. Negara boleh kosong bila Indonesia.",
      "3. Nilai rupiah ditulis angka saja, tanpa Rp dan tanpa titik. Mis. 15000000.",
      "4. Nilai harta adalah nilai per 31 Desember tahun pajak.",
      "5. Jangan mengubah judul kolom dan nama tab. Baris boleh ditambah sampai 500 baris per tab.",
      "6. Impor file ini di kotak Excel pada tab Generator aplikasi. Aplikasi membuat XML terpisah untuk tiap tab yang terisi.",
      "7. Di Coretax, unggah tiap XML pada bagian harta yang sesuai di Lampiran L-1."
    ];
    steps.forEach((t, i) => { idRows[7 + i] = [{ v: t, s: i ? 9 : 6 }]; });
    idRows[16] = [{ v: "Tab dalam file ini:", s: 6 }];
    idRows[17] = [{ v: TPL_SUM_SHEET, s: 6 }, { v: "Jumlah harta dan total nilai per jenis, terhitung otomatis dari tab 1 sampai 6. Jangan diisi.", s: 9 }];
    CFG.categories.forEach((c, i) => { idRows[18 + i] = [{ v: sheetNameOf(c, i), s: 6 }, { v: c.intro || c.label, s: 9 }]; });
    idRows[25] = [{ v: "Alat bantu mandiri, bukan aplikasi resmi DJP. Periksa kembali data di Coretax sebelum SPT dikirim.", s: 2 }];
    sheets.push({ name: TPL_ID_SHEET, rows: idRows, cols: [{ w: 24 }, { w: 48 }, { w: 60 }], tab: KORAL,
      merges: ["A2:C2", "A9:C9", "A10:C10", "A11:C11", "A12:C12", "A13:C13", "A14:C14", "A15:C15", "B18:C18", ...CFG.categories.map((c, i) => `B${19 + i}:C${19 + i}`)],
      heights: { 1: 48 } });
    // tab RINGKASAN: rumus dari tab 1 sampai 6
    {
      const q = (n) => `'${n.replace(/'/g, "''")}'`;
      const sum = [];
      sum[0] = [{ v: "Ringkasan daftar harta", s: 1 }];
      sum[1] = [{ v: "Terhitung otomatis dari tab 1 sampai 6. Jangan diisi. Pakai angka ini untuk mencocokkan jumlah dan total nilai harta di SPT setelah XML diunggah ke Coretax.", s: 9 }];
      sum[3] = ["Jenis harta", "Tab", "Jumlah harta", "Total nilai per 31 Desember (Rp)", "Kolom yang dijumlahkan", "Total harga perolehan (Rp)"].map((v) => ({ v, s: 3 }));
      let tN = 0, tV = 0, tP = 0;
      CFG.categories.forEach((cat, i) => {
        const sh = q(sheetNameOf(cat, i)), r = 5 + i, rows = (withData && src.data[cat.id]) || [];
        const ci = (k) => cat.fields.findIndex((f) => f.key === k);
        const vc = colName(ci(cat.valueKey)), vf = cat.fields[ci(cat.valueKey)];
        const pk = ["CostOfAcquisition", "ReceivableValue"].find((k) => ci(k) >= 0);
        const n = rows.length, val = rows.reduce((a, x) => a + (+x[cat.valueKey] || 0), 0), per = pk ? rows.reduce((a, x) => a + (+x[pk] || 0), 0) : 0;
        tN += n; tV += val; tP += per;
        sum[r - 1] = [
          { v: cat.label, s: 6 }, { v: sheetNameOf(cat, i) },
          { f: `COUNTA(${sh}!A4:A${MAXR + 3})`, v: withData ? n : "" },
          { f: `SUM(${sh}!${vc}4:${vc}${MAXR + 3})`, v: withData ? val : "", s: 5 },
          { v: vf.label.replace(/\s*\(Rp\)/, ""), s: 9 },
          pk ? { f: `SUM(${sh}!${colName(ci(pk))}4:${colName(ci(pk))}${MAXR + 3})`, v: withData ? per : "", s: 5 } : { v: "–" }
        ];
      });
      const L = 5 + CFG.categories.length - 1;
      sum[L] = [{ v: "Total semua harta", s: 6 }, { v: "", s: 0 }, { f: `SUM(C5:C${L})`, v: withData ? tN : "", s: 10 }, { f: `SUM(D5:D${L})`, v: withData ? tV : "", s: 10 }, { v: "" }, { f: `SUM(F5:F${L})`, v: withData ? tP : "", s: 10 }];
      sum[L + 2] = [{ v: "Catatan", s: 6 }];
      sum[L + 3] = [{ v: "Jumlah harta dihitung dari baris yang kolom Jenis harta-nya terisi. Total nilai menjumlahkan kolom nilai per 31 Desember tiap jenis (Kas: saldo; Piutang: sisa piutang; Investasi: nilai per 31 Desember; harta lain: nilai saat ini). Total harga perolehan tidak ada untuk Kas; untuk Piutang dipakai nilai piutang awal.", s: 9 }];
      sum[L + 4] = [{ v: "Bila angka di Coretax berbeda, periksa apakah ada harta yang belum diunggah atau terunggah dua kali.", s: 9 }];
      sheets.push({ name: TPL_SUM_SHEET, rows: sum, cols: [{ w: 30 }, { w: 18 }, { w: 14 }, { w: 30 }, { w: 30 }, { w: 28 }], tab: "FFFFB59C",
        merges: ["A2:F2", `A${L + 4}:F${L + 4}`, `A${L + 5}:F${L + 5}`], heights: { 1: 34, [L + 3]: 48 } });
    }
    // satu tab per kelompok
    CFG.categories.forEach((cat, i) => {
      const codeList = addList("Kode " + cat.short, cat.codes.map((c) => `${c.code} – ${c.label}`));
      const optLists = {};
      cat.fields.filter((f) => f.type === "select").forEach((f) => { optLists[f.key] = addList(f.label + " (" + cat.short + ")", f.options.map((o) => o.label)); });
      const rows = [
        [{ v: `${i + 1}. ${cat.label}`, s: 1 }],
        cat.fields.map((f) => ({ v: tplHint(cat, f), s: 2 })),
        cat.fields.map((f) => ({ v: tplHeader(f), s: f.required ? 3 : 8 }))
      ];
      if (withData) (src.data[cat.id] || []).forEach((r) => rows.push(cat.fields.map((f) => {
        const v = r[f.key] ?? "";
        if (f.type === "code") return { v: codeText(cat, v), s: 4 };
        if (f.type === "select") { const o = f.options.find((o) => o.code === v); return { v: o ? o.label : v, s: 0 }; }
        if (f.type === "remarks") { const o = CFG.remarks.find((o) => o.code === v && v); return { v: o ? o.label : v, s: 4 }; }
        if (f.type === "money") return { v, num: true, s: 5 };
        if (f.type === "year") return { v, num: true };
        return { v, s: 4 };
      })));
      const dv = [];
      cat.fields.forEach((f, ci) => {
        const rng = `${colName(ci)}4:${colName(ci)}${MAXR + 3}`;
        const pr = { title: f.label, prompt: tplHint(cat, f) + (f.help && f.type !== "tin" ? ". " + f.help : "") };
        if (f.type === "code") dv.push({ sqref: rng, list: codeList, ...pr });
        else if (f.type === "country") dv.push({ sqref: rng, list: countryList, ...pr });
        else if (f.type === "select") dv.push({ sqref: rng, list: optLists[f.key], ...pr });
        else if (f.type === "remarks") dv.push({ sqref: rng, list: remarksList, ...pr });
        else dv.push({ sqref: rng, ...pr });
      });
      const cols = cat.fields.map((f) => ({
        w: f.type === "code" ? 40 : f.type === "money" ? 22 : f.type === "year" ? 12 : f.type === "remarks" ? 26 : f.type === "country" ? 18 : 26,
        s: f.type === "money" ? 5 : (f.type === "year" || f.type === "select" ? 0 : 4)
      }));
      sheets.push({ name: sheetNameOf(cat, i), rows, cols, dv, freeze: 3, tab: TEAL, heights: { 1: 42, 2: 34 } });
    });
    sheets.push({ name: "REF", rows: ref, cols: refCols, hidden: true });
    return buildXlsx(sheets);
  }

  /* ---------------- impor tabel (Excel / tempel / CSV) ---------------- */
  function fieldMatch(cat, header) {
    const h = norm(header); if (!h) return null;
    return cat.fields.find((f) => [f.excel, f.key, f.label, ...(f.aliases || [])].some((a) => norm(a) === h)) || null;
  }
  function detectHeader(rows, onlyCat) {
    let best = null;
    const cats = onlyCat ? [onlyCat] : CFG.categories;
    for (let r = 0; r < Math.min(rows.length, 25); r++) {
      const row = rows[r]; if (!row) continue;
      for (const cat of cats) {
        const map = {}; const used = new Set();
        row.forEach((cell, ci) => { const f = cell && fieldMatch(cat, cell.v); if (f && !used.has(f.key)) { map[ci] = f; used.add(f.key); } });
        const n = used.size; const score = n / cat.fields.length;
        if (n >= 3 && used.has("Code") && (!best || score > best.score || (score === best.score && n > best.n))) best = { row: r, cat, map, score, n };
      }
    }
    return best && (best.score >= 0.6 || (onlyCat && best.n >= 3)) ? best : null;
  }
  function detectProfile(rows, upto) {
    const p = {};
    for (let r = 0; r < Math.min(rows.length, upto ?? 10); r++) {
      const row = rows[r] || [];
      for (let c = 0; c < row.length - 1; c++) {
        const lab = norm(row[c]?.v), val = row[c + 1];
        if (!val || val.v === "") continue;
        if (!p.tin && (lab === "npwp" || lab === "nik" || lab === "niknpwp" || lab === "npwpwp" || lab === "tin")) p.tin = normalizeValue({ type: "tin" }, val.v, val.num);
        if (!p.year && (lab === "tahunpajak" || lab === "taxperiodyear" || lab === "taxyear")) p.year = normalizeValue({ type: "year" }, val.v, val.num);
        if (!p.name && (lab === "namawajibpajak" || lab === "namawp")) p.name = String(val.v).trim();
        if (!p.versi && lab === "versitemplate") p.versi = String(val.v).trim().replace(/^v/i, "");
      }
    }
    return p;
  }
  function rowsToRecords(rows, startRow, map, cat) {
    const out = [];
    for (let r = startRow; r < rows.length; r++) {
      const row = rows[r]; if (!row) continue;
      if (!row.some((c) => c && String(c.v).trim() !== "")) continue;
      const rec = { _id: uid() };
      cat.fields.forEach((f) => (rec[f.key] = ""));
      Object.entries(map).forEach(([ci, f]) => { const c = row[ci]; rec[f.key] = normalizeValue(f, c ? c.v : "", c ? c.num : false); });
      if (!cat.fields.some((f) => f.type !== "remarks" && rec[f.key] !== "")) continue;
      out.push(rec);
    }
    return out;
  }
  function importTable(rows, opts = {}) {
    const hdr = detectHeader(rows, opts.cat);
    if (hdr) return { cat: hdr.cat, rows: rowsToRecords(rows, hdr.row + 1, hdr.map, hdr.cat), profile: detectProfile(rows, hdr.row), header: true };
    if (opts.cat) { // tanpa judul kolom: pakai urutan kolom template
      const map = {}; opts.cat.fields.forEach((f, i) => (map[i] = f));
      let start = rows.findIndex((r) => r && r[0] && /^\s*\d{3,4}\b/.test(String(r[0].v)));
      if (start < 0) start = 0;
      return { cat: opts.cat, rows: rowsToRecords(rows, start, map, opts.cat), profile: detectProfile(rows, start), header: false };
    }
    return null;
  }
  function parseDelimited(text) {
    text = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
    const first = text.split("\n")[0];
    const delim = first.includes("\t") ? "\t" : (first.split(";").length > first.split(",").length ? ";" : ",");
    const rows = []; let row = [], cur = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"' && cur === "") q = true;
      else if (ch === delim) { row.push(cur); cur = ""; }
      else if (ch === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
      else cur += ch;
    }
    if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
    return rows.map((r) => r.map((v) => ({ v: v.trim(), num: false })));
  }
  function guessCatFromName(name) {
    const n = norm(name);
    if (n.includes("tidakbergerak") || n.includes("nonmovable")) return catById("tidakbergerak");
    if (n.includes("bergerak") || n.includes("movable")) return catById("bergerak");
    if (n.includes("kas") || n.includes("cash")) return catById("kas");
    if (n.includes("piutang") || n.includes("receivable")) return catById("piutang");
    if (n.includes("investasi") || n.includes("invesment") || n.includes("investment")) return catById("investasi");
    if (n.includes("lainnya") || n.includes("other")) return catById("lainnya");
    return null;
  }
  async function importFile(file, forcedCat) {
    const name = file.name, lower = name.toLowerCase();
    if (lower.endsWith(".xml")) return parseXmlText(await file.text(), name);
    if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
      const rows = parseDelimited(await file.text());
      const res = forcedCat ? importTable(rows, { cat: forcedCat }) : (importTable(rows) || importTable(rows, { cat: guessCatFromName(name) }));
      if (!res || !res.cat) throw new Error("Judul kolom tidak dikenali.");
      return [{ ...res, source: name }];
    }
    if (/\.xls[xm]$/.test(lower)) {
      const sheets = await readXlsx(await file.arrayBuffer());
      const results = [];
      const idSheet = sheets.find((s) => TPL_OLD_ID.some((n) => norm(s.name) === norm(n)));
      const idProfile = idSheet ? detectProfile(idSheet.rows, 30) : null;
      const tplVersi = idSheet ? (idProfile.versi || "uji") : null;
      for (const sh of sheets) {
        if (/^ref$/i.test(sh.name) || sh === idSheet || norm(sh.name) === norm(TPL_SUM_SHEET)) continue;
        const sc = forcedCat || (idSheet ? catFromSheetName(sh.name) : null);
        const res = importTable(sh.rows, sc ? { cat: sc } : {});
        if (res && res.rows.length) {
          if (idSheet) res.rows.forEach((r) => tplDefaults(res.cat, r, { tin: idProfile.tin || "", name: idProfile.name || "" }));
          results.push({ ...res, profile: { ...(idProfile || {}), ...(res.profile || {}) }, tplVersi, source: `${name} › ${sh.name}` });
        }
      }
      if (idSheet && !results.length) throw new Error("Semua tab jenis harta di file ini masih kosong.");
      if (!results.length) {
        const cat = forcedCat || guessCatFromName(name); const data = sheets.find((s) => /^data$/i.test(s.name)) || sheets[0];
        if (cat && data) { const res = importTable(data.rows, { cat }); if (res && res.rows.length) results.push({ ...res, source: `${name} › ${data.name}` }); }
      }
      if (!results.length) throw new Error("Kelompok harta tidak dikenali dari judul kolom. Pilih kelompok hartanya di kotak \"Kelompok harta\" di atas, lalu impor ulang.");
      return results;
    }
    if (lower.endsWith(".xls")) throw new Error("Format .xls lama belum didukung. Buka di Excel lalu Simpan Sebagai .xlsx.");
    throw new Error("Jenis file tidak didukung.");
  }
  /* isian kosong di Excel taxyapper: negara = Indonesia, kepemilikan = sendiri, NIK/nama pemilik dari tab MULAI */
  function tplDefaults(cat, r, prof) {
    cat.fields.forEach((f) => {
      if (r[f.key] !== "") return;
      if (f.type === "country") r[f.key] = "Indonesia";
      else if (f.type === "select" && f.key === "OwnershipType" && f.default) r[f.key] = f.default;
    });
    cat.fields.forEach((f) => {
      if (r[f.key] !== "" || !f.autofill) return;
      const w = f.autofillWhen; if (w && r[w.field] !== w.equals) return;
      r[f.key] = prof[f.autofill] || "";
    });
  }
  /* setelah impor: buka jenis harta pertama yang perlu diperbaiki (atau yang pertama diimpor), tampilkan tabelnya */
  function focusAfterImport(results) {
    const ids = [...new Set(results.map((r) => r.cat.id))];
    const bad = ids.find((id) => catStatus(catById(id)).err);
    state.active = bad || ids[0]; onlyErr = false; $("#q").value = ""; save(); renderAll();
    const k = $("#kotak-excel"); if (k) k.open = false;
    setTimeout(() => $("#tabs").scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }
  function applyImport(results, mode, log) {
    const replaced = new Set(), noted = new Set();
    results.forEach((res) => {
      const { cat, rows, profile } = res;
      if (mode === "replace" && !replaced.has(cat.id)) { state.data[cat.id] = []; replaced.add(cat.id); }
      state.data[cat.id].push(...rows);
      let note = "";
      if (profile?.name && !state.profile.name) state.profile.name = profile.name;
      if (profile?.tin && /^\d{16}$/.test(profile.tin)) {
        if (!state.profile.tin) { state.profile.tin = profile.tin; note += " NPWP diambil dari file."; if (profile.year && /^\d{4}$/.test(profile.year)) state.profile.year = profile.year; }
        else if (profile.tin !== state.profile.tin) note += ` NPWP di file (${profile.tin}) berbeda dengan NPWP di aplikasi – yang dipakai tetap NPWP di aplikasi.`;
      }
      if (profile?.year && /^\d{4}$/.test(profile.year) && profile.year !== state.profile.year) note += ` Tahun pajak di file: ${profile.year} (aplikasi: ${state.profile.year}). Ubah tahun pajak di langkah 1 bila perlu.`;
      const bad = rows.filter((r) => Object.keys(validateRow(cat, r).errors).length).length;
      if (noted.has(note)) note = ""; else noted.add(note);
      log(bad ? "warn" : "ok", `✔ ${esc(res.source)}: ${rows.length} baris → <b>${esc(cat.label)}</b>${bad ? `, <b>${bad}</b> baris perlu diperbaiki (ditandai merah)` : ""}.${esc(note)}`);
      state.active = cat.id;
    });
    save(); renderAll();
  }

  /* ---------------- unduh ---------------- */
  let hostDl = null; // penyimpanan file saat dibuka di pratinjau Claude (bila tersedia)
  async function download(blob, name) {
    if (hostDl) {
      try {
        if (/\.xml$/i.test(name)) { const t = await blob.text(); blob = zip([{ name, text: t }]); name = name.replace(/\.xml$/i, ".zip"); }
        await hostDl.save({ filename: name, data: blob }); return;
      } catch (e) { if (e && e.code === "declined") return; toast("File tidak bisa disimpan di tampilan ini."); return; }
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  const fileBase = (cat) => `${cat.fileName} - ${state.profile.tin || "NPWP"} - ${state.profile.year}`;
  async function guardedDownload(cats, fn) {
    const pe = validateProfile();
    if (Object.keys(pe).length) { toast("Lengkapi NPWP dan tahun pajak di langkah 1 terlebih dahulu."); showView("generator"); $("#p-tin").focus(); return; }
    const errs = cats.map((c) => [c, catStatus(c).err]).filter(([, n]) => n);
    if (errs.length) {
      const ok = await confirmDlg("Masih ada data yang belum valid",
        `<p>${errs.map(([c, n]) => `<b>${esc(c.label)}</b>: ${n} baris`).join("<br>")}</p><p>Coretax kemungkinan akan menolak file ini. Sebaiknya perbaiki dulu baris bertanda merah. Tetap unduh?</p>`, "Tetap unduh");
      if (!ok) return;
    }
    fn();
  }

  /* ---------------- dialog konfirmasi ---------------- */
  function confirmDlg(title, html, yes = "Ya, lanjutkan") {
    return new Promise((resolve) => {
      const d = $("#dlg-confirm"); $("#cf-title").textContent = title; $("#cf-body").innerHTML = html; $("#cf-yes").textContent = yes;
      const done = (v) => { d.close(); $("#cf-yes").onclick = $("#cf-no").onclick = null; resolve(v); };
      $("#cf-yes").onclick = () => done(true); $("#cf-no").onclick = () => done(false);
      d.oncancel = (e) => { e.preventDefault(); done(false); };
      d.showModal();
    });
  }

  /* ---------------- render ---------------- */
  function renderProfile() {
    $("#p-tin").value = state.profile.tin; $("#p-year").value = state.profile.year; $("#p-name").value = state.profile.name || "";
    const e = validateProfile();
    $("#p-tin-count").textContent = `${state.profile.tin.length}/16`;
    $("#p-tin").classList.toggle("invalid", !!e.tin && state.profile.tin !== "");
    $("#p-tin-msg").innerHTML = e.tin && state.profile.tin !== "" ? `<div class="errmsg">${e.tin}</div>` : "";
    $("#p-year").classList.toggle("invalid", !!e.year);
    $("#p-year-msg").innerHTML = e.year ? `<div class="errmsg">${e.year}</div>` : "";
  }
  function renderTabs() {
    $("#tabs").innerHTML = CFG.categories.map((c) => {
      const n = state.data[c.id].length, st = n ? catStatus(c) : { err: 0 };
      const ket = (c.intro || "").split(/[.]/)[0].split(",").slice(0, 3).join(",");
      return `<button type="button" class="cat" data-cat="${c.id}" aria-pressed="${c.id === state.active}" title="${esc(c.intro || "")}"><b>${esc(c.label)}</b><span>${esc(ket)}</span><em aria-label="${n} harta">${n}</em>${st.err ? `<i class="cat-err" aria-label="${st.err} perlu diperbaiki">${st.err} perlu diperbaiki</i>` : ""}</button>`;
    }).join("");
  }
  function codeLabel(cat, code) { const c = cat.codes.find((x) => x.code === code); return c ? c.label : ""; }
  let onlyErr = false;
  /* baris yang tampil di tabel (mengikuti pencarian & filter), dipakai juga untuk tombol Berikutnya di formulir */
  function visibleRows() {
    const cat = catById(state.active), rows = state.data[cat.id];
    const q = $("#q").value.trim().toLowerCase();
    return rows.map((r, i) => [r, i]).filter(([r]) => (!q || Object.values(r).join(" ").toLowerCase().includes(q) || codeLabel(cat, r.Code).toLowerCase().includes(q)) && (!onlyErr || Object.keys(validateRow(cat, r).errors).length));
  }
  function renderTable() {
    const cat = catById(state.active), rows = state.data[cat.id];
    const q = $("#q").value.trim().toLowerCase();
    const nErr = rows.filter((r) => Object.keys(validateRow(cat, r).errors).length).length;
    if (!nErr) onlyErr = false;
    $("#only-err").checked = onlyErr; $("#only-err-wrap").hidden = !nErr; $("#only-err-n").textContent = nErr;
    $("#fix-banner").innerHTML = nErr ? `<div class="alert warn fixbar"><span><b>${nErr} baris ${esc(cat.label)}</b> perlu diperbaiki (ditandai merah).</span><button class="btn sm primary" data-act="fix">Perbaiki satu per satu</button></div>` : "";
    const shown = visibleRows();
    const dispF = (cat.display || []).map((k) => cat.fields.find((f) => f.key === k)).filter(Boolean);
    const valF = cat.fields.find((f) => f.key === cat.valueKey);
    if (!rows.length) {
      $("#table").innerHTML = `<div class="empty">Belum ada data ${esc(cat.label)}.<br><br><button class="btn primary" data-act="add">＋ Tambah harta pertama</button></div>`;
    } else {
      $("#table").innerHTML = `<table><thead><tr><th>No</th><th>Jenis harta</th>${dispF.map((f) => `<th>${esc(f.label)}</th>`).join("")}<th>Tahun</th><th class="num">${esc(valF ? valF.label : "Nilai")}</th><th>Status</th><th></th></tr></thead><tbody>${
        shown.map(([r, i]) => {
          const v = validateRow(cat, r), ne = Object.keys(v.errors).length, nw = Object.keys(v.warnings).length;
          const tip = esc([...Object.entries(v.errors), ...Object.entries(v.warnings)].map(([k, m]) => `${(cat.fields.find((f) => f.key === k) || {}).label || k}: ${m}`).join("\n"));
          const st = ne ? `<span class="st err" title="${tip}">${ne} kesalahan</span>` : nw ? `<span class="st warn" title="${tip}">Periksa</span>` : `<span class="st ok">OK</span>`;
          return `<tr class="${ne ? "rowerr" : ""}" data-i="${i}"><td>${i + 1}</td><td><span class="chip">${esc(r.Code)}</span> ${esc(codeLabel(cat, r.Code))}</td>${dispF.map((f) => `<td>${esc(r[f.key])}</td>`).join("")}<td>${esc(r.Year)}</td><td class="num">${rupiah(r[cat.valueKey])}</td><td>${st}</td>
            <td style="white-space:nowrap"><button class="btn sm" data-act="edit" data-i="${i}">Ubah</button> <button class="btn sm" data-act="dup" data-i="${i}" title="Salin baris">⧉</button> <button class="btn sm danger" data-act="del" data-i="${i}" title="Hapus">🗑</button></td></tr>`;
        }).join("")}</tbody></table>${!shown.length ? `<div class="empty">${q ? `Tidak ada yang cocok dengan "${esc(q)}".` : "Semua baris sudah benar."}</div>` : ""}`;
    }
    const total = rows.reduce((a, r) => a + (+r[cat.valueKey] || 0), 0);
    $("#cat-total").innerHTML = rows.length ? `${rows.length} harta · Total ${esc(valF ? valF.label.replace(/\s*\(Rp\)/, "") : "nilai")}: <b>Rp ${rupiah(total)}</b>` : "";
  }
  function renderSummary() {
    const pe = validateProfile();
    let grand = 0, totalErr = 0;
    const body = CFG.categories.map((c) => {
      const rows = state.data[c.id], st = catStatus(c), tot = rows.reduce((a, r) => a + (+r[c.valueKey] || 0), 0);
      grand += tot; totalErr += st.err;
      const status = !rows.length ? `<span class="muted small">Kosong</span>` : st.err ? `<span class="st err">${st.err} baris salah</span>` : st.warn ? `<span class="st warn">${st.warn} perlu dicek</span>` : `<span class="st ok">Siap</span>`;
      return `<tr><td>${c.icon || ""} ${esc(c.label)}</td><td class="num">${rows.length}</td><td class="num">${rupiah(tot)}</td><td>${status}</td>
        <td style="white-space:nowrap"><button class="btn sm primary" data-xml="${c.id}" ${rows.length ? "" : "disabled"}>⬇ XML</button> <button class="btn sm" data-xlsx="${c.id}" ${rows.length ? "" : "disabled"} title="Unduh Excel versi DJP (tata letak template Coretax)">Excel</button> <button class="btn sm" data-goto="${c.id}" ${rows.length ? "" : "disabled"}>Lihat</button></td></tr>`;
    }).join("");
    const html = `<thead><tr><th>Kelompok harta</th><th class="num">Jumlah</th><th class="num">Nilai per 31 Des (Rp)</th><th>Status</th><th>Unduh</th></tr></thead><tbody>${body}</tbody><tfoot><tr><th>Total</th><th class="num">${CFG.categories.reduce((a, c) => a + state.data[c.id].length, 0)}</th><th class="num">${rupiah(grand)}</th><th colspan="2"></th></tr></tfoot>`;
    $("#summary").innerHTML = html;
    const msgs = [];
    if (pe.tin) msgs.push(`<div class="alert err">Isi NIK/NPWP 16 digit di langkah 1.</div>`);
    if (pe.year) msgs.push(`<div class="alert err">Isi tahun pajak di langkah 1.</div>`);
    if (totalErr) msgs.push(`<div class="alert warn">Ada ${totalErr} baris yang belum valid. Klik <b>Lihat</b>, lalu perbaiki baris bertanda merah.</div>`);
    $("#global-alert").innerHTML = msgs.join("");
    $("#btn-zip").disabled = $("#btn-tpl-zip").disabled = !CFG.categories.some((c) => state.data[c.id].length);
  }

  /* ---------------- menu utama ---------------- */
  const VIEWS = ["generator", "update", "panduan", "kontak"];
  function tallyLoad() {
    const d = document, w = "https://tally.so/widgets/embed.js";
    const v = () => { if (typeof Tally !== "undefined") Tally.loadEmbeds(); else d.querySelectorAll("iframe[data-tally-src]:not([src])").forEach((e) => { e.src = e.dataset.tallySrc; }); };
    if (typeof Tally !== "undefined") v();
    else if (!d.querySelector(`script[src="${w}"]`)) { const sc = d.createElement("script"); sc.src = w; sc.onload = v; sc.onerror = v; d.body.appendChild(sc); }
  }
  function showView(v, opts = {}) {
    if (v === "keamanan") { showView("panduan", { noScroll: true }); const d = $("#keamanan"); d.open = true; setTimeout(() => d.scrollIntoView({ block: "start" }), 50); return; }
    if (v === "excel") { showView("generator", { noScroll: true }); $("#kotak-excel").open = true; setTimeout(() => $("#kotak-excel").scrollIntoView({ behavior: "smooth", block: "start" }), 50); return; }
    if (!VIEWS.includes(v)) v = "generator";
    document.querySelectorAll("[data-v]").forEach((el) => (el.hidden = el.id !== "v-" + v));
    document.querySelectorAll("#mainnav [data-view]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === v)));
    if (v === "kontak") tallyLoad();
    if (!opts.noHash) { try { history.replaceState(null, "", v === "generator" ? location.pathname + location.search : "#" + v); } catch (e) { /* abaikan */ } }
    if (!opts.noScroll) window.scrollTo({ top: 0 });
  }
  function renderAll() { renderProfile(); renderTabs(); renderTable(); renderSummary(); }

  /* ---------------- form tambah/ubah ---------------- */
  let editing = null; // {catId, index|null}
  let touched = new Set();
  function fieldInput(f, cat, v) {
    const id = "f-" + f.key; const val = v ?? "";
    switch (f.type) {
      case "code": {
        const groups = {}; cat.codes.forEach((c) => (groups[c.group || ""] ||= []).push(c));
        const opt = (c) => `<option value="${esc(c.code)}" ${c.code === val ? "selected" : ""}>${esc(c.code)} – ${esc(c.label)}</option>`;
        const known = cat.codes.some((c) => c.code === val);
        return `<select id="${id}"><option value="">— pilih jenis —</option>${!known && val ? `<option value="${esc(val)}" selected>${esc(val)} (tidak dikenal)</option>` : ""}${Object.entries(groups).map(([g, cs]) => g ? `<optgroup label="${esc(g)}">${cs.map(opt).join("")}</optgroup>` : cs.map(opt).join("")).join("")}</select>`;
      }
      case "select": {
        const known = f.options.some((o) => o.code === val);
        return `<select id="${id}">${f.required ? "" : '<option value=""></option>'}${!known && val ? `<option value="${esc(val)}" selected>${esc(val)} (tidak valid)</option>` : ""}${!known && !val ? '<option value="" selected>— pilih —</option>' : ""}${f.options.map((o) => `<option value="${esc(o.code)}" ${o.code === val ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select>`;
      }
      case "remarks":
        return `<select id="${id}">${CFG.remarks.map((r) => `<option value="${esc(r.code)}" ${r.code === val ? "selected" : ""}>${esc(r.label)}</option>`).join("")}${!CFG.remarks.some((r) => r.code === val) ? `<option value="${esc(val)}" selected>${esc(val)} (tidak valid)</option>` : ""}</select>`;
      case "money":
        return `<div class="money"><span>Rp</span><input type="text" id="${id}" inputmode="numeric" value="${esc(val === "" ? "" : rupiah(val) || val)}" placeholder="0" autocomplete="off"></div>`;
      case "year":
        return `<input type="text" id="${id}" inputmode="numeric" maxlength="4" value="${esc(val)}" placeholder="${esc(state.profile.year || "2025")}">`;
      case "tin":
        return `<input type="text" id="${id}" inputmode="${f.soft ? "text" : "numeric"}" maxlength="30" value="${esc(val)}" placeholder="16 digit" autocomplete="off">`;
      case "country":
        return `<input type="text" id="${id}" list="countries" value="${esc(val)}" placeholder="Ketik nama negara…" autocomplete="off">`;
      default:
        return `<input type="text" id="${id}" value="${esc(val)}" placeholder="${esc(f.example ? "Contoh: " + f.example : "")}" autocomplete="off">`;
    }
  }
  function openForm(catId, index) {
    const cat = catById(catId); editing = { catId, index }; touched = new Set();
    let row = index != null ? { ...state.data[catId][index] } : { _id: uid() };
    if (index == null) cat.fields.forEach((f) => { row[f.key] = f.default ?? ""; });
    applyAutofill(cat, row);
    $("#form-title").textContent = (index != null ? "Ubah " : "Tambah ") + cat.label.toLowerCase() + (index != null ? ` (baris ${index + 1})` : "");
    $("#btn-save-more").style.display = index != null ? "none" : "";
    const order = visibleRows().map(([, i]) => i), pos = index != null ? order.indexOf(index) : -1;
    editing.order = order; editing.orig = index != null ? JSON.stringify(state.data[catId][index]) : null;
    $("#nav-row").hidden = index == null || order.length < 2 && pos >= 0;
    $("#btn-save-next").style.display = index != null && pos >= 0 && pos < order.length - 1 ? "" : "none";
    $("#btn-prev").disabled = pos <= 0; $("#btn-next").disabled = pos < 0 || pos >= order.length - 1;
    $("#nav-pos").textContent = pos >= 0 ? `${pos + 1} dari ${order.length}${onlyErr ? " (perlu diperbaiki)" : ""}` : "";
    $("#form-fields").innerHTML = cat.fields.map((f) => {
      const wide = ["code", "remarks"].includes(f.type) || (f.type === "text" && /Location|Additional/.test(f.key));
      return `<div style="${wide ? "grid-column:1/-1" : ""}"><label class="f" for="f-${f.key}">${esc(f.label)} ${f.required ? '<span class="req">*</span>' : ""}${f.type === "tin" ? `<span class="counter" id="cnt-${f.key}"></span>` : ""}</label>${fieldInput(f, cat, row[f.key])}${f.help ? `<div class="help">${esc(f.help)}</div>` : ""}<div id="msg-${f.key}"></div></div>`;
    }).join("");
    // event per field
    cat.fields.forEach((f) => {
      const el = $("#f-" + f.key);
      if (f.type === "money") el.addEventListener("input", () => { const d = digits(el.value); el.value = d ? Number(d).toLocaleString("id-ID") : ""; });
      if (f.type === "year") el.addEventListener("input", () => { el.value = digits(el.value).slice(0, 4); });
      if (f.type === "tin") { const upd = () => { const c = $("#cnt-" + f.key); if (c) c.textContent = /^\d*$/.test(el.value) ? `${el.value.length}/16` : ""; }; el.addEventListener("input", upd); upd(); }
      el.addEventListener("change", () => {
        touched.add(f.key);
        if (cat.fields.some((x) => x.autofillWhen && x.autofillWhen.field === f.key)) {
          const r = readForm(cat); applyAutofill(cat, r, true);
          cat.fields.filter((x) => x.autofillWhen && x.autofillWhen.field === f.key).forEach((x) => { const e2 = $("#f-" + x.key); e2.value = r[x.key]; e2.dispatchEvent(new Event("input")); });
        }
        showFormMsgs(cat, readForm(cat), false);
      });
    });
    if (index != null) cat.fields.forEach((f) => touched.add(f.key));
    showFormMsgs(cat, row, false);
    $("#dlg-form").showModal();
    const firstErr = index != null ? Object.keys(validateRow(cat, row).errors)[0] : null;
    (firstErr && $("#f-" + firstErr) || $("#f-Code"))?.focus();
  }
  function applyAutofill(cat, row, force) {
    cat.fields.forEach((f) => {
      if (!f.autofill) return;
      const src = f.autofill === "tin" ? state.profile.tin : state.profile.name;
      if (!src) return;
      if (f.autofillWhen) {
        if (row[f.autofillWhen.field] !== f.autofillWhen.equals) { if (force && row[f.key] === src) row[f.key] = ""; return; }
        if (force || !row[f.key]) row[f.key] = src;
      } else if (!row[f.key] && !force) row[f.key] = src;
    });
  }
  function readForm(cat) {
    const r = {};
    cat.fields.forEach((f) => { const el = $("#f-" + f.key); r[f.key] = normalizeValue(f, el ? el.value : "", false); if (f.type === "money") r[f.key] = digits(el.value); });
    return r;
  }
  function showFormMsgs(cat, row, showErrors) {
    const v = validateRow(cat, row);
    cat.fields.forEach((f) => {
      const e = (showErrors || touched.has(f.key)) && v.errors[f.key], w = v.warnings[f.key];
      $("#msg-" + f.key).innerHTML = e ? `<div class="errmsg">${esc(e)}</div>` : w ? `<div class="warnmsg">⚠ ${esc(w)}</div>` : "";
      $("#f-" + f.key)?.classList.toggle("invalid", !!e);
    });
    return v;
  }
  /* pindah baris di formulir: simpan dulu bila ada perubahan */
  function navForm(step, mustSave) {
    const cat = catById(editing.catId), order = editing.order || [], pos = order.indexOf(editing.index);
    const r = readForm(cat), cur = state.data[cat.id][editing.index];
    const changed = cat.fields.some((f) => String(r[f.key] ?? "") !== String(cur[f.key] ?? ""));
    if (changed || mustSave) {
      const v = showFormMsgs(cat, r, true);
      if (Object.keys(v.errors).length) { const k = Object.keys(v.errors)[0]; $("#f-" + k)?.focus(); toast("Perbaiki isian bertanda merah dulu, atau klik Tutup untuk membatalkan perubahan."); return; }
      r._id = cur._id; state.data[cat.id][editing.index] = r; save(); renderAll();
    }
    // urutan baru (baris yang sudah benar bisa hilang dari filter "perlu diperbaiki")
    const fresh = visibleRows().map(([, i]) => i);
    let target;
    if (step > 0) target = fresh.find((i) => order.indexOf(i) > pos) ?? order.slice(pos + 1).find((i) => fresh.includes(i));
    else target = [...fresh].reverse().find((i) => order.indexOf(i) > -1 && order.indexOf(i) < pos);
    if (target == null) { $("#dlg-form").close(); toast(changed ? "Tersimpan. Ini baris terakhir." : "Ini baris terakhir."); return; }
    if (changed) toast("Tersimpan.");
    openForm(cat.id, target);
  }
  function saveForm(more) {
    const cat = catById(editing.catId); const r = readForm(cat);
    const v = showFormMsgs(cat, r, true);
    if (Object.keys(v.errors).length) { const k = Object.keys(v.errors)[0]; $("#f-" + k)?.focus(); toast("Masih ada isian yang perlu diperbaiki."); return; }
    const list = state.data[cat.id];
    if (editing.index != null) { r._id = list[editing.index]._id; list[editing.index] = r; }
    else { r._id = uid(); list.push(r); }
    save(); renderAll();
    if (more) {
      // pertahankan isian yang biasanya sama (kode, negara, tahun, kepemilikan) untuk entri berikutnya
      const keep = {}; cat.fields.forEach((f) => { if (["code", "country", "select", "year", "remarks"].includes(f.type)) keep[f.key] = r[f.key]; });
      openForm(cat.id, null); cat.fields.forEach((f) => { if (keep[f.key] != null) { const el = $("#f-" + f.key); el.value = keep[f.key]; } });
      const r2 = readForm(cat); applyAutofill(cat, r2, true);
      cat.fields.filter((f) => f.autofill).forEach((f) => { $("#f-" + f.key).value = r2[f.key] ?? ""; });
      touched = new Set(); showFormMsgs(cat, readForm(cat), false);
      toast("Tersimpan. Silakan isi harta berikutnya.");
    } else { $("#dlg-form").close(); toast("Tersimpan."); }
  }

  /* ---------------- events ---------------- */
  function bind() {
    $("#mainnav").addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (b) showView(b.dataset.view); });
    $("#mainnav").addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const bs = Array.from(document.querySelectorAll("#mainnav [data-view]")), i = bs.indexOf(document.activeElement); if (i < 0) return;
      const n = bs[(i + (e.key === "ArrowRight" ? 1 : bs.length - 1)) % bs.length]; n.focus(); showView(n.dataset.view, { noScroll: true });
    });
    $("#sheetlist").innerHTML = `<span class="sheet ref">${TPL_ID_SHEET}</span><span class="sheet ref">${TPL_SUM_SHEET}</span>` + CFG.categories.map((c, i) => `<span class="sheet">${esc(sheetNameOf(c, i))}</span>`).join("");
    $("#btn-tpl").onclick = () => download(templateBlob(false), `Excel versi taxyapper v${TPL_VERSI} - Daftar Harta SPT Tahunan OP.xlsx`);
    $("#btn-djp").onclick = () => djpDownload(false);
    $("#btn-djp-data").onclick = () => djpDownload(true);
    $("#btn-tpl-data").onclick = () => download(templateBlob(true), tplName(state));
    // Update Template
    const du = $("#drop-upd"), fu = $("#file-upd");
    du.onclick = () => fu.click();
    du.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fu.click(); } });
    du.addEventListener("dragover", (e) => { e.preventDefault(); du.classList.add("over"); });
    du.addEventListener("dragleave", () => du.classList.remove("over"));
    du.addEventListener("drop", (e) => { e.preventDefault(); du.classList.remove("over"); handleUpdate(e.dataTransfer.files); });
    fu.onchange = () => { handleUpdate(fu.files); fu.value = ""; };
    $("#pb-hasil").addEventListener("click", (e) => { const b = e.target.closest("[data-upd]"); if (b && UPD[b.dataset.upd]) download(UPD[b.dataset.upd].blob, UPD[b.dataset.upd].name); });
    $("#pb-ver").textContent = `v${TPL_VERSI} (${TPL_LOG[0].tgl})`; $("#tpl-ver-tag").textContent = `v${TPL_VERSI}`;
    $("#pb-new").innerHTML = TPL_LOG[0].isi.map((x) => `<li>${esc(x)}</li>`).join("");
    $("#pb-log").innerHTML = TPL_LOG.map((l) => `<dt><b>v${esc(l.v)}</b><br><small>${esc(l.tgl)}</small></dt><dd>${l.isi.map(esc).join("<br>")}</dd>`).join("");
    $("#app-ver").textContent = APP_LOG[0].v;
    $("#app-log").innerHTML = APP_LOG.map((l) => `<dt>${esc(l.v)}<br><small>${esc(l.tgl)}</small></dt><dd>${esc(l.isi)}</dd>`).join("");
    const dt = $("#drop-tpl"), ft = $("#file-tpl");
    dt.onclick = () => ft.click();
    dt.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ft.click(); } });
    dt.addEventListener("dragover", (e) => { e.preventDefault(); dt.classList.add("over"); });
    dt.addEventListener("dragleave", () => dt.classList.remove("over"));
    dt.addEventListener("drop", (e) => { e.preventDefault(); dt.classList.remove("over"); handleTpl(e.dataTransfer.files); });
    ft.onchange = () => { handleTpl(ft.files); ft.value = ""; };
    $("#p-tin").addEventListener("input", (e) => { e.target.value = digits(e.target.value).slice(0, 16); state.profile.tin = e.target.value; save(); renderProfile(); renderTabs(); renderTable(); renderSummary(); });
    $("#p-year").addEventListener("input", (e) => { e.target.value = digits(e.target.value).slice(0, 4); state.profile.year = e.target.value; save(); renderProfile(); renderTabs(); renderTable(); renderSummary(); });
    $("#p-name").addEventListener("input", (e) => { state.profile.name = e.target.value; save(); });
    $("#tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-cat]"); if (!b) return; state.active = b.dataset.cat; $("#q").value = ""; onlyErr = false; save(); renderTabs(); renderTable(); });
    $("#q").addEventListener("input", renderTable);
    $("#btn-add").onclick = () => openForm(state.active, null);
    $("#table").addEventListener("click", async (e) => {
      const b = e.target.closest("[data-act]");
      const tr = e.target.closest("tr[data-i]");
      if (!b && tr) return openForm(state.active, +tr.dataset.i);
      if (!b) return;
      const i = +b.dataset.i, list = state.data[state.active];
      if (b.dataset.act === "add") openForm(state.active, null);
      if (b.dataset.act === "edit") openForm(state.active, i);
      if (b.dataset.act === "dup") { list.splice(i + 1, 0, { ...list[i], _id: uid() }); save(); renderAll(); toast("Baris disalin. Ubah seperlunya."); }
      if (b.dataset.act === "del") { if (await confirmDlg("Hapus harta?", `<p>Baris ${i + 1} (${esc(list[i].Code)} ${esc(codeLabel(catById(state.active), list[i].Code))}) akan dihapus.</p>`, "Hapus")) { list.splice(i, 1); save(); renderAll(); } }
    });
    $("#btn-clear").onclick = async () => {
      const cat = catById(state.active); if (!state.data[cat.id].length) return;
      if (await confirmDlg("Kosongkan kelompok ini?", `<p>Semua ${state.data[cat.id].length} baris <b>${esc(cat.label)}</b> akan dihapus. Tindakan ini tidak bisa dibatalkan (kecuali Anda punya file cadangan).</p>`, "Kosongkan")) { state.data[cat.id] = []; save(); renderAll(); }
    };
    $("#btn-save").onclick = () => saveForm(false);
    $("#btn-save-more").onclick = () => saveForm(true);
    $("#btn-save-next").onclick = () => navForm(1, true);
    $("#btn-next").onclick = () => navForm(1, false);
    $("#btn-prev").onclick = () => navForm(-1, false);
    $("#form").addEventListener("keydown", (e) => { if (e.altKey && (e.key === "ArrowRight" || e.key === "ArrowLeft") && editing.index != null) { e.preventDefault(); navForm(e.key === "ArrowRight" ? 1 : -1, false); } });
    $("#fix-banner").addEventListener("click", (e) => { if (!e.target.closest("[data-act=fix]")) return; onlyErr = true; renderTable(); const f = visibleRows()[0]; if (f) openForm(state.active, f[1]); });
    $("#only-err").onchange = (e) => { onlyErr = e.target.checked; renderTable(); };
    $("#form").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); saveForm(false); } });

    // impor
    document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => b.closest("dialog").close()));
    $("#btn-import").onclick = () => {
      $("#import-log").innerHTML = "";
      $("#icat").innerHTML = `<option value="">Deteksi otomatis dari judul kolom</option>` + CFG.categories.map((c) => `<option value="${c.id}">${esc(c.label)}</option>`).join("");
      $("#dlg-import").showModal();
    };
    const drop = $("#drop"), fi = $("#file-import");
    drop.onclick = () => fi.click();
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("over"));
    drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); handleFiles(e.dataTransfer.files); });
    fi.onchange = () => { handleFiles(fi.files); fi.value = ""; };

    // tempel
    $("#btn-paste").onclick = () => {
      const cat = catById(state.active);
      $("#paste-title").textContent = "Tempel dari Excel – " + cat.label;
      $("#paste-cols").innerHTML = cat.fields.map((f, i) => `<span class="chip">${String.fromCharCode(65 + i)}: ${esc(f.excel.replace(/\s*\*$/, ""))}</span>`).join(" ");
      $("#paste-area").value = ""; $("#paste-log").innerHTML = ""; $("#dlg-paste").showModal();
    };
    $("#btn-paste-go").onclick = () => {
      const cat = catById(state.active), text = $("#paste-area").value;
      const lg = $("#paste-log"); lg.innerHTML = "";
      if (!text.trim()) { lg.innerHTML = `<div class="err">Belum ada yang ditempel.</div>`; return; }
      const res = importTable(parseDelimited(text), { cat });
      if (!res || !res.rows.length) { lg.innerHTML = `<div class="err">Tidak ada baris data yang terbaca. Pastikan kolom pertama berisi kode harta (mis. ${esc(cat.codes[0].code)}).</div>`; return; }
      const mode = document.querySelector("input[name=pmode]:checked").value;
      applyImport([{ ...res, source: "Tempelan" }], mode, () => {});
      $("#dlg-paste").close();
      toast(`${res.rows.length} baris dimasukkan ke ${cat.label}.`);
    };

    // unduh
    const sumClick = (e) => {
      const x = e.target.closest("[data-xml]"), y = e.target.closest("[data-xlsx]"), g = e.target.closest("[data-goto]");
      if (x) { const cat = catById(x.dataset.xml); guardedDownload([cat], () => download(new Blob([buildXml(cat)], { type: "application/xml" }), fileBase(cat) + ".xml")); }
      if (y) { const cat = catById(y.dataset.xlsx); download(xlsxBlob(cat), fileBase(cat) + ".xlsx"); }
      if (g) { state.active = g.dataset.goto; showView("generator", { noScroll: true }); renderTabs(); renderTable(); $("#sec-data").scrollIntoView({ behavior: "smooth" }); }
    };
    $("#summary").addEventListener("click", sumClick);
    $("#btn-tpl-zip").onclick = () => $("#btn-zip").onclick();
    $("#btn-tpl-clear").onclick = () => { $("#tpl-log").innerHTML = ""; $("#tpl-result").hidden = true; };
    $("#btn-tpl-review").onclick = () => $("#sec-out").scrollIntoView({ behavior: "smooth" });
    $("#btn-zip").onclick = () => {
      const cats = CFG.categories.filter((c) => state.data[c.id].length);
      guardedDownload(cats, () => download(zip(cats.map((c) => ({ name: fileBase(c) + ".xml", text: buildXml(c) }))), `XML Daftar Harta - ${state.profile.tin} - ${state.profile.year}.zip`));
    };
    $("#btn-wipe").onclick = async () => {
      if (!(await confirmDlg("Hapus data dari perangkat ini?", "<p>Semua isian di aplikasi ini, termasuk NPWP dan daftar harta, akan dihapus dari browser perangkat ini. File yang sudah Anda unduh tidak ikut terhapus. Simpan dulu ke Excel atau cadangan bila masih diperlukan.</p>", "Hapus semua"))) return;
      try { localStorage.removeItem(STORE_KEY); } catch (e) { /* abaikan */ }
      state = { profile: { tin: "", year: String(new Date().getFullYear() - 1), name: "" }, data: {}, active: null };
      ensureData(); renderAll(); toast("Data dihapus dari perangkat ini.");
    };
    document.addEventListener("click", (e) => {
      const a = e.target.closest("[data-goto-sec]"); if (!a) return;
      e.preventDefault(); showView("panduan", { noScroll: true });
      const d = document.getElementById(a.dataset.gotoSec); if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth", block: "start" }); }
    });
    $("#btn-simpan").onclick = () => $("#dlg-simpan").showModal();
    $("#dlg-simpan").addEventListener("click", (e) => {
      const b = e.target.closest("[data-simpan]"); if (!b) return;
      $("#dlg-simpan").close();
      const has = CFG.categories.some((c) => state.data[c.id].length);
      if (b.dataset.simpan === "taxyapper") download(templateBlob(true), tplName(state));
      if (b.dataset.simpan === "djp") { if (!has) return toast("Belum ada data untuk disimpan."); djpDownload(true); }
      if (b.dataset.simpan === "json") saveJson();
    });
    const saveJson = () => download(new Blob([JSON.stringify({ app: "generator-xml-harta", saved: new Date().toISOString(), ...state }, null, 1)], { type: "application/json" }), `Cadangan Daftar Harta - ${state.profile.tin || "NPWP"} - ${state.profile.year}.json`);
    $("#btn-restore").onclick = () => $("#file-restore").click();
    $("#file-restore").onchange = async (e) => {
      const f = e.target.files[0]; e.target.value = ""; if (!f) return;
      try {
        const s = JSON.parse(await f.text()); if (!s.data || !s.profile) throw new Error();
        if (!(await confirmDlg("Buka cadangan?", "<p>Data yang sedang ada di aplikasi akan diganti dengan isi file cadangan.</p>", "Buka"))) return;
        state = { profile: s.profile, data: s.data, active: s.active }; ensureData(); save(); renderAll(); toast("Cadangan dibuka.");
      } catch { toast("File cadangan tidak valid."); }
    };
    $("#btn-sample").onclick = async (e) => {
      e.preventDefault();
      if (CFG.categories.some((c) => state.data[c.id].length) && !(await confirmDlg("Muat data contoh?", "<p>Data saat ini akan diganti dengan data contoh.</p>", "Muat contoh"))) return;
      loadSample(); toast("Data contoh dimuat.");
    };
  }
  async function handleFiles(files) {
    const lg = $("#import-log"); const log = (cls, html) => lg.insertAdjacentHTML("beforeend", `<div class="${cls}">${html}</div>`);
    const mode = document.querySelector("input[name=imode]:checked").value;
    const all = [];
    for (const f of Array.from(files)) {
      try { all.push(...(await importFile(f, catById($("#icat").value)))); }
      catch (err) { log("err", `✖ ${esc(f.name)}: ${esc(err.message || err)}`); }
    }
    if (all.length) { applyImport(all, mode, log); focusAfterImport(all); }
  }
  const tplName = (src) => `Excel versi taxyapper v${TPL_VERSI} - Daftar Harta - ${src.profile.tin || "NPWP"} - ${src.profile.year || "tahun"}.xlsx`;
  const UPD = [];
  async function handleUpdate(files) {
    const ul = $("#pb-hasil");
    for (const f of Array.from(files)) {
      let html;
      try {
        const res = await importFile(f, null);
        const src = { profile: { tin: "", year: "", name: "" }, data: {} };
        CFG.categories.forEach((c) => (src.data[c.id] = []));
        res.forEach((r) => {
          src.data[r.cat.id].push(...r.rows);
          ["tin", "year", "name"].forEach((k) => { if (!src.profile[k] && r.profile && r.profile[k]) src.profile[k] = r.profile[k]; });
        });
        const v = res[0].tplVersi, n = res.reduce((a, r) => a + r.rows.length, 0), cats = new Set(res.map((r) => r.cat.id)).size;
        const asal = v ? `Excel versi taxyapper ${tplLabel(v)}${v === TPL_VERSI ? " (sudah versi terbaru)" : ""}` : "Excel versi DJP / ekspor Coretax";
        const i = UPD.push({ blob: templateBlob(true, src), name: tplName(src) }) - 1;
        html = `<li><span><b>${esc(f.name)}</b><small>${esc(asal)} → v${TPL_VERSI}. ${n} harta dari ${cats} jenis dipindahkan${src.profile.tin ? "" : ". NPWP belum ada, isi di tab MULAI"}.</small></span><button class="btn primary sm" data-upd="${i}">⬇ Unduh versi terbaru</button></li>`;
        download(UPD[i].blob, UPD[i].name);
      } catch (err) {
        html = `<li><span><b>${esc(f.name)}</b><small class="errmsg">${esc(err.message || err)}</small></span></li>`;
      }
      ul.insertAdjacentHTML("afterbegin", html);
    }
  }
  async function handleTpl(files) {
    const lg = $("#tpl-log"); lg.innerHTML = "";
    const log = (cls, html) => lg.insertAdjacentHTML("beforeend", `<div class="${cls}">${html}</div>`);
    const mode = document.querySelector("input[name=tmode]:checked").value;
    const all = [];
    for (const f of Array.from(files)) {
      try { all.push(...(await importFile(f, null))); }
      catch (err) { log("err", `✖ ${esc(f.name)}: ${esc(err.message || err)}`); }
    }
    if (!all.length) { $("#tpl-result").hidden = true; return; }
    applyImport(all, mode, log);
    focusAfterImport(all);
    const oldV = all.find((r) => r.tplVersi && r.tplVersi !== TPL_VERSI);
    if (oldV) log("warn", `File ini Excel versi taxyapper ${esc(tplLabel(oldV.tplVersi))}. Datanya tetap terbaca. Untuk versi terbaru (v${TPL_VERSI}), buka tab <b>Update Template</b>.`);
    const cats = [...new Set(all.map((r) => r.cat))];
    log("ok", `Terbaca <b>${cats.length}</b> jenis harta, jadi akan ada <b>${cats.length}</b> file XML. Unduh sekaligus di bawah, atau per jenis di bagian 3.`);
    if (validateProfile().tin || validateProfile().year) log("warn", "NPWP atau tahun pajak belum terisi di tab MULAI. Lengkapi di tab Generator, langkah 1, sebelum mengunduh XML.");
    $("#tpl-result").hidden = false;
  }
  function loadSample() {
    state.profile = { tin: "3374041708870003", year: "2025", name: "BUDI SANTOSO" };
    const r = (o) => ({ _id: uid(), ...o });
    state.data = {
      kas: [r({ Code: "0101", AccountNumber: "TUNAI", AccountOnBehalfOf: "BUDI SANTOSO", BankName: "-", Country: "Indonesia", Year: "2025", Balance: "5000000", Remarks: "" }),
            r({ Code: "0102", AccountNumber: "1234567890", AccountOnBehalfOf: "BUDI SANTOSO", BankName: "BANK MANDIRI", Country: "Indonesia", Year: "2018", Balance: "48250000", Remarks: "" })],
      piutang: [], investasi: [r({ Code: "0307", Country: "Indonesia", BankTIN: "0013446133054000", BankName: "PT BANK SINARMAS", AccountNumber: "RD-778899", CostOfAcquisition: "25000000", Year: "2024", CurrentBalance: "26800000", Remarks: "" })],
      bergerak: [r({ Code: "0402", AssetModel: "HONDA BEAT", PoliceRegistrationNumber: "H 1234 AB", OwnershipType: "TAXPAYER", OwnershipTIN: "3374041708870003", OwnershipName: "BUDI SANTOSO", Year: "2022", CostOfAcquisition: "18500000", FairMarketValue: "18500000", Remarks: "" })],
      tidakbergerak: [r({ Code: "0502", LocationOfAsset: "Jl. Pandanaran No. 1, Semarang", PropertySizeLand: "120 m2", PropertySizeBuilding: "90 m2", SourceOfOwnership: "Debt", CertificateNumber: "SHM 01234", Year: "2019", CostOfAcquisition: "650000000", FairMarketValue: "650000000", Remarks: "" })],
      lainnya: [r({ Code: "0701", Year: "2023", ProofOfOwnership: "Sertifikat Antam", AdditionalInformation: "Emas batangan 10 gram", CostOfAcquisition: "11000000", FairMarketValue: "11000000", Remarks: "" })]
    };
    ensureData(); save(); renderAll();
  }

  /* ---------------- start ---------------- */
  async function start() {
    if (/^https?:/.test(location.protocol)) {
      try {
        const res = await fetch("harta-config.json", { cache: "no-cache" });
        if (res.ok) { const ext = await res.json(); if (ext && Array.isArray(ext.categories)) CFG = Object.assign({}, CFG, ext); }
      } catch (e) { /* tidak ada konfigurasi eksternal: pakai bawaan */ }
    }
    indexCountries();
    $("#countries").innerHTML = (CFG.countries || []).map((c) => `<option value="${esc(c[1])}">`).join("");
    $("#cfg-ver").textContent = CFG.versi || "template Coretax";
    load(); bind(); renderAll();
    showView((location.hash || "").slice(1), { noHash: true, noScroll: true });
    try { if (window.claude && typeof window.claude.use === "function") window.claude.use("downloads").then((d) => { hostDl = d || null; }, () => {}); } catch (e) { /* bukan di pratinjau */ }
  }
  // Penghitung kunjungan GoatCounter tanpa cookie dan tanpa skrip luar.
  // Hanya path tetap yang dikirim: tanpa isian, nama file, query, hash, atau referrer. Hanya berjalan di domain situs.
  function hitungKunjungan() {
    if (location.hostname !== "xmlhartaop.taxyapper.my.id" || window.top !== window.self) return;
    const img = new Image(1, 1);
    img.referrerPolicy = "no-referrer";
    img.src = "https://taxyapper.goatcounter.com/count?p=%2Fxmlhartaop&t=Generator%20XML%20Harta" + (navigator.webdriver ? "&b=153" : "") + "&rnd=" + Math.random().toString(36).slice(2, 7);
  }
  window.__hartaApp = { get state() { return state; }, buildXml: (id) => buildXml(catById(id)), importFile, templateBlob, showView, readXlsx, parseMoney, expandE };
  start();
  hitungKunjungan();
})();
