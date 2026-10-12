const fs = require('fs');
const os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType,
  AlignmentType, BorderStyle, ShadingType, VerticalAlign, Header, Footer, LevelFormat, TableLayoutType,
  HorizontalPositionRelativeFrom, VerticalPositionRelativeFrom, TextWrappingType,
} = require('docx');

const NAVY = '0E2A47', CYAN = '0E7490', ICE = 'E6F4F8', MUTED = '5B7189', LINE = 'D5E0E9', INK = '12283F';
const FONT = 'Noto Naskh Arabic';
const W = 9906;

// Route: node quote.js out.docx [مدينة التحميل] [مدينة التنزيل] — omitted cities stay as yellow placeholders
const FROM = process.argv[3], TO = process.argv[4];
const ROUTE = FROM && TO ? `من ${FROM} إلى ${TO}` : 'من [مدينة التحميل] إلى [مدينة التنزيل]';
// QUOTE_TYPE=rental: monthly truck hire with driver; the two cities are then the work sites.
const RENTAL = process.env.QUOTE_TYPE === 'rental';
// Addressee: CLIENT="..." (and optional CLIENT_ADDR); without CLIENT the name and attention line stay as placeholders.
const CLIENT = process.env.CLIENT, CLIENT_ADDR = process.env.CLIENT_ADDR;

// Text pieces: strings, or {t, ph:true} for placeholders, or {t, b, c, s}
function runs(parts, base = {}) {
  if (!Array.isArray(parts)) parts = [parts];
  return parts.map(p => {
    if (typeof p === 'string') p = { t: p };
    const size = (p.s || base.s || 11) * 2;
    const bold = p.b ?? base.b ?? false;
    return new TextRun({
      text: p.t, rightToLeft: !p.ltr, bold, boldComplexScript: bold,
      size, sizeComplexScript: size,
      color: p.c || base.c || INK,
      font: { ascii: FONT, hAnsi: FONT, cs: FONT, eastAsia: FONT },
      highlight: p.ph ? 'yellow' : undefined,
    });
  });
}
const ph = t => ({ t, ph: true });
const city = (name, holder, b, c) => (name ? { t: name, b, c } : { t: holder, ph: true, b, c });
function P(parts, o = {}) {
  return new Paragraph({
    bidirectional: true, alignment: o.align || AlignmentType.START,
    spacing: { before: o.before ?? 0, after: o.after ?? 100, line: o.line ?? 276 },
    border: o.border, numbering: o.numbering, keepNext: o.keepNext,
    children: runs(parts, o),
  });
}
const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const noBorders = { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none };
const thin = { style: BorderStyle.SINGLE, size: 4, color: LINE };
function cell(children, width, o = {}) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA }, columnSpan: o.span,
    verticalAlign: o.v || VerticalAlign.CENTER,
    shading: o.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: o.fill } : undefined,
    rowSpan: o.rowSpan,
    margins: { top: o.mt ?? 70, bottom: o.mb ?? 70, left: 110, right: 110 },
    borders: o.borders || { top: thin, bottom: thin, left: thin, right: thin },
    children: Array.isArray(children) ? children : [children],
  });
}
function table(widths, rows, o = {}) {
  return new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: widths, visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED, borders: o.borders, rows,
  });
}
function heading(t) {
  return P([{ t, b: true, c: NAVY, s: 12 }], { before: 150, after: 70, keepNext: true,
    border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: CYAN, space: 2 } } });
}

// ===== header: logo (right) + document title (left)
const logo = fs.readFileSync(path.join(__dirname, '../brand/logo-horizontal.png'));
// Manager's signature; if the file is missing the letter keeps an empty space to sign by hand.
const signature = fs.existsSync(path.join(__dirname, '../brand/signature.png')) ? fs.readFileSync(path.join(__dirname, '../brand/signature.png')) : null;
// Signature placement (EMU, 914400 = 1 inch) inside the 5600-twip signature cell, measured from its left edge.
// It moves a little on every letter; SIG_DX / SIG_DY (cm, + = left / down) nudge it on purpose.
const EMU_CM = 360000, SIG_W = 125, SIG_H = Math.round(125 * 389 / 623);
const rnd = (a, b) => a + Math.random() * (b - a);
const SIG_X = Math.round((5.2 - SIG_W * 2.54 / 96 - 0.6 - Number(process.env.SIG_DX ?? rnd(-0.3, 0.8))) * EMU_CM);
const SIG_Y = Math.round((0.35 + Number(process.env.SIG_DY ?? rnd(-0.25, 0.15))) * EMU_CM);
// Stamp tilt changes on every quotation (15°–40° either way) so no two letters look copy-pasted;
// set STAMP_ANGLE to force a value.
const STAMP_ANGLE = process.env.STAMP_ANGLE !== undefined ? Number(process.env.STAMP_ANGLE)
  : Math.round((15 + Math.random() * 25) * (Math.random() < 0.5 ? -1 : 1));
// The tilt is baked into the image (not a Word rotation) so every viewer shows it the same way.
const stampFile = path.join(os.tmpdir(), `hn-stamp-${process.pid}.png`);
execFileSync('python3', ['-I', path.join(__dirname, 'stamp.py'), path.join(__dirname, '../brand/stamp-original.png'), String(STAMP_ANGLE), stampFile]);
const stamp = fs.readFileSync(stampFile);
fs.unlinkSync(stampFile);
const header = new Header({ children: [
  table([5200, W - 5200], [new TableRow({ children: [
    cell(new Paragraph({ bidirectional: true, alignment: AlignmentType.START, children: [
      new ImageRun({ type: 'png', data: logo, transformation: { width: 196, height: 64 } }) ] }), 5200, { borders: noBorders }),
    cell([
      P([{ t: 'عرض سعر', b: true, s: 20, c: NAVY }], { align: AlignmentType.END, after: 0, line: 260 }),
    ], W - 5200, { borders: noBorders }),
  ] })], { borders: noBorders }),
  new Paragraph({ spacing: { after: 0 }, border: { bottom: { style: BorderStyle.SINGLE, size: 24, color: CYAN, space: 1 } }, children: [] }),
] });

// ===== footer: registration data
const footer = new Footer({ children: [
  P([{ t: 'مؤسسة هوى نجد للنقليات', b: true, c: NAVY },
     '  |  السجل التجاري: 1010616305  |  الرقم الموحد: 7016425071  |  الرقم الضريبي: 310241783300003'],
    { align: AlignmentType.CENTER, s: 7.5, c: MUTED, after: 0, line: 230,
      border: { top: { style: BorderStyle.SINGLE, size: 10, color: NAVY, space: 3 } } }),
  P(['الرياض - حي العارض - طريق الملك عبدالعزيز  |  الجوال: 0550994799 - 0537262620  |  Info@hawaanajd.com  |  www.hawaanajd.com'],
    { align: AlignmentType.CENTER, s: 7.5, c: MUTED, after: 0, line: 230 }),
] });

// ===== reference strip
const label = (t) => ({ t, c: MUTED, s: 9 });
// Quotation date: today in Saudi time (or QUOTE_DATE=YYYY-MM-DD), Gregorian plus Umm al-Qura Hijri.
const QDATE = process.env.QUOTE_DATE ? new Date(`${process.env.QUOTE_DATE}T12:00:00`) : new Date();
const dmy = (cal) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat(`en-u-ca-${cal}`, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Riyadh' })
    .formatToParts(QDATE).map(x => [x.type, x.value]));
  return `${p.day} / ${p.month} / ${p.year.replace(/\D/g, '')}`;
};
const TODAY = { g: `${dmy('gregory')}م`, h: `${dmy('islamic-umalqura')}هـ` };
const QNUM = process.env.QUOTE_NO; // e.g. QUOTE_NO=001
const meta = table([2900, 4106, 2900], [new TableRow({ children: [
  cell(P([label('رقم العرض:  '), { t: `HN-Q-${new Date().getFullYear()}-`, b: true }, QNUM ? { t: QNUM, b: true } : ph('001')], { after: 0 }), 2900, { fill: ICE }),
  cell(P([label('التاريخ:  '), { t: TODAY.g, b: true }, '  ', label('الموافق '), { t: TODAY.h, b: true }], { after: 0, s: 9.5 }), 4106, { fill: ICE }),
  cell(P([label('صلاحية العرض:  '), { t: '15 يوماً', b: true }, label('  من تاريخه')], { after: 0 }), 2900, { fill: ICE }),
] })]);

// ===== price table: one row per truck type, priced per trip (no trip count, VAT excluded)
// Trucks come as extra args "النوع:السعر", e.g. لوبد:6000 "تريلا سطحة:5500"; none = two placeholder rows.
// Rental rows may carry a third field, the round-trip transport price: "كرين 50 طن:30000:7000".
// A trailing "+" ("مان لفت 16 م:15000:7000+") merges that transport cell with the next row (both move together).
const TRUCKS = process.argv.slice(5).map(a => {
  const [type, price, tr] = a.split(':');
  return { type, price: Number(price), transport: tr ? Number(tr.replace('+', '')) : undefined, mergeNext: !!tr && tr.endsWith('+') };
});
const trucks = TRUCKS.length ? TRUCKS : Array.from({ length: RENTAL ? 4 : 2 }, () => ({}));
const money = n => n.toLocaleString('en-US');
const cw = RENTAL ? [560, 2100, 3066, 2000, 2180] : [560, 2300, 4846, 2200];
const th = (t, w) => cell(P([{ t, b: true, c: 'FFFFFF', s: 9.5 }], { after: 0, align: AlignmentType.CENTER }), w, { fill: NAVY });
const td = (parts, w, o = {}) => cell(P(parts, { after: 0, s: 10.5, align: o.align || AlignmentType.CENTER, line: 280, b: o.b }), w, o);
const siteA = (b, c) => city(FROM, '[موقع العمل]', b, c), siteB = (b, c) => city(TO, '[موقع العمل]', b, c);
const routeCell = cell([
  P(RENTAL
    ? [{ t: 'تأجير شهري مع السائق للعمل في ', b: true }, siteA(true), { t: ' و', b: true }, siteB(true)]
    : [{ t: 'نقل حمولات من ', b: true }, city(FROM, '[مدينة التحميل]', true), { t: ' إلى ', b: true }, city(TO, '[مدينة التنزيل]', true)],
    { after: 0, s: 10.5, line: 280, align: AlignmentType.CENTER }),
], cw[2], { rowSpan: trucks.length });
const priceRows = [
  new TableRow({ tableHeader: true, children: ['م', RENTAL ? 'المعدات / الشاحنات' : 'نوع الشاحنة', 'البيان', RENTAL ? 'الإيجار الشهري (ريال)' : 'سعر الرحلة (ريال)', ...(RENTAL ? ['سعر النقل ذهاباً وإياباً (ريال)'] : [])].map((t, i) => th(t, cw[i])) }),
  ...trucks.map((tr, i) => new TableRow({ children: [
    td(String(i + 1), cw[0]),
    td([tr.type ? { t: tr.type, b: true } : ph(RENTAL ? '[المعدة / الشاحنة]' : '[نوع الشاحنة]')], cw[1]),
    ...(i === 0 ? [routeCell] : []),
    td([tr.price ? { t: money(tr.price), b: true, c: NAVY } : ph('[ ]')], cw[3], { fill: ICE }),
    // Transport price column (rental only); a merged cell is written once, the row below it has no cell of its own.
    ...(RENTAL && !(i > 0 && trucks[i - 1].mergeNext) ? [cell([
      P([tr.transport ? { t: money(tr.transport), b: true, c: NAVY } : ph('[ ]')], { after: 0, s: 10.5, align: AlignmentType.CENTER, line: 280 }),
      ...(tr.mergeNext ? [P([{ t: 'للمعدتين معاً', c: MUTED, s: 8.5 }], { after: 0, align: AlignmentType.CENTER, line: 240 })] : []),
    ], cw[4], { fill: ICE, rowSpan: tr.mergeNext ? 2 : undefined })] : []),
  ] })),
];

// ===== signature block
const sign = table([5600, W - 5600], [new TableRow({ children: [
  cell([
    P([{ t: 'مؤسسة هوى نجد للنقليات', b: true, c: NAVY }], { after: 40 }),
    P(['المدير العام / فيصل السبيعي'], { after: 40 }),
    new Paragraph({ bidirectional: true, alignment: AlignmentType.START, spacing: { before: 0, after: 0 }, children: [
      ...runs([{ t: 'التوقيع:', c: MUTED, s: 9.5 }]),
      // Floating so it can sit a little higher or lower and shift sideways, like a real hand signature.
      ...(signature ? [new ImageRun({ type: 'png', data: signature, transformation: { width: SIG_W, height: SIG_H },
        floating: { horizontalPosition: { relative: HorizontalPositionRelativeFrom.COLUMN, offset: SIG_X },
          verticalPosition: { relative: VerticalPositionRelativeFrom.PARAGRAPH, offset: SIG_Y },
          wrap: { type: TextWrappingType.NONE }, allowOverlap: true, behindDocument: false } })] : []),
    ] }),
    P([''], { after: 700 }),
  ], 5600, { borders: noBorders, v: VerticalAlign.TOP }),
  cell([
    new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: [
      new ImageRun({ type: 'png', data: stamp, transformation: { width: 128, height: 128 } }) ] }),
  ], W - 5600, { borders: noBorders, v: VerticalAlign.TOP }),
] })], { borders: noBorders });

const bullet = (parts) => P(parts, { numbering: { reference: 'bul', level: 0 }, after: 50 });
const num = (parts) => P(parts, { numbering: { reference: 'num', level: 0 }, after: 50 });

const doc = new Document({
  creator: 'مؤسسة هوى نجد للنقليات', title: RENTAL ? 'عرض سعر - تأجير معدات مع السائق' : `عرض سعر - نقل ${ROUTE}`,
  styles: { default: { document: { run: { font: { ascii: FONT, hAnsi: FONT, cs: FONT, eastAsia: FONT }, size: 21, sizeComplexScript: 21, rightToLeft: true } } } },
  numbering: { config: [
    { reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '■', alignment: AlignmentType.START,
      style: { run: { color: CYAN, size: 14 }, paragraph: { indent: { start: 360, hanging: 260 } } } }] },
    { reference: 'num', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START,
      style: { run: { color: CYAN, bold: true }, paragraph: { indent: { start: 360, hanging: 300 } } } }] },
  ] },
  sections: [{
    properties: { page: { margin: { top: 1950, bottom: 1050, left: 1000, right: 1000, header: 500, footer: 380 } } },
    headers: { default: header }, footers: { default: footer },
    children: [
      meta,
      P([''], { after: 60 }),
      P([{ t: 'السادة / ', b: true, s: 12 }, CLIENT ? { t: CLIENT + '\u200E', b: true, s: 12, ltr: /^[\x00-\x7F]+$/.test(CLIENT) } : ph('[اسم الشركة]'), { t: '          المحترمين', b: true, s: 12 }], { after: 40 }),
      ...(CLIENT
        ? (CLIENT_ADDR ? [P([{ t: CLIENT_ADDR, c: MUTED }], { after: 140 })] : [P([''], { after: 100 })])
        : [P([{ t: 'عناية: ', c: MUTED }, ph('[اسم المسؤول ومنصبه]')], { after: 140 })]),
      P('السلام عليكم ورحمة الله وبركاته، وبعد،', { after: 120 }),
      new Paragraph({ bidirectional: true, spacing: { after: 140 },
        border: { right: { style: BorderStyle.SINGLE, size: 24, color: CYAN, space: 6 } },
        children: runs([{ t: 'الموضوع: ', b: true, c: NAVY }, ...(RENTAL
          ? [{ t: 'عرض سعر لتأجير معدات مع السائق للعمل في ', b: true, c: CYAN }, siteA(true, CYAN), { t: ' و', b: true, c: CYAN }, siteB(true, CYAN)]
          : [{ t: 'عرض سعر لنقل حمولات من ', b: true, c: CYAN }, city(FROM, '[مدينة التحميل]', true, CYAN), { t: ' إلى ', b: true, c: CYAN }, city(TO, '[مدينة التنزيل]', true, CYAN)])], { s: 11 }) }),
      P(RENTAL
        ? ['إشارةً إلى طلبكم استئجار معدات مع السائق للعمل في ', siteA(), ' و', siteB(), ' بإيجار شهري، يسرّنا أن نقدم لكم عرض سعرنا الموضح أدناه:']
        : ['إشارةً إلى طلبكم نقل حمولات من ', city(FROM, '[مدينة التحميل]'), ' إلى ', city(TO, '[مدينة التنزيل]'), '، يسرّنا أن نقدم لكم عرض سعرنا الموضح أدناه:'],
        { after: 160, line: 320, align: AlignmentType.BOTH }),

      table(cw, priceRows),
      P([{ t: RENTAL ? 'الإيجار المذكور لكل معدة شهرياً.' : 'الأسعار المذكورة لكل رحلة.', c: MUTED, s: 9.5 }], { before: 80, after: 60 }),

      heading('نطاق الخدمة'),
      ...(RENTAL ? [
        bullet('توفير المعدات المطلوبة بحالة فنية جيدة مع السائق.'),
        bullet(['تشغيل المعدات في مواقع العمل في ', siteA(), ' و', siteB(), '.']),
      ] : [
        bullet('توفير الشاحنات المناسبة للحمولة بحالة فنية جيدة.'),
        bullet(['النقل من موقع التحميل في ', city(FROM, '[مدينة التحميل]'), ' إلى موقع التنزيل في ', city(TO, '[مدينة التنزيل]'), '، مع متابعة الرحلة والتواصل مع مسؤول الشحنة حتى التسليم.']),
      ]),

      heading('الشروط والأحكام'),
      num('الأسعار بالريال السعودي، ولا تشمل ضريبة القيمة المضافة (15%).'),
      ...(RENTAL ? [
        num('الأسعار شاملة الديزل.'),
        num('يشمل الجدول سعر نقل المعدات إلى مواقعها ذهاباً وإياباً.'),
        num('يتولى العميل استخراج تصاريح دخول المعدات والسائقين إلى مواقع العمل في حال تطلّب الأمر ذلك.'),
        num('شروط الدفع: شهرياً مقدماً.'),
      ] : [
        num('يتولى العميل أعمال التحميل والتنزيل وتوفير معداتها، ما لم يُتفق كتابياً على خلاف ذلك.'),
        num('يتولى العميل استخراج تصاريح دخول الشاحنات والسائقين إلى مواقع التحميل والتنزيل في حال تطلّب الأمر ذلك.'),
        num(`شروط الدفع: ${process.env.PAYMENT || 'مقدماً لكل رحلة يتم تحميلها.'}`),
      ]),
      num('يبدأ التنفيذ بعد استلام أمر التعميد أو توقيع العقد.'),

            P(['آملين أن يحظى عرضنا بقبولكم، ولأي استفسار نسعد بتواصلكم على الجوال: ', { t: '0550994799 - 0537262620', b: true, c: CYAN }], { before: 140, after: 40 }),
      P([{ t: 'وتفضلوا بقبول فائق الاحترام والتقدير،،،', b: true }], { after: 100 }),
      sign,
      new Paragraph({ spacing: { before: 0, after: 0, line: 20, lineRule: 'exact' }, children: [new TextRun({ text: '', size: 2 })] }),
    ],
  }],
});

Packer.toBuffer(doc).then(b => { fs.writeFileSync(process.argv[2], b); console.log('ok, stamp angle', STAMP_ANGLE, 'signature x/y cm', (SIG_X / EMU_CM).toFixed(2), (SIG_Y / EMU_CM).toFixed(2)); });
