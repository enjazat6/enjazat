const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType,
  AlignmentType, BorderStyle, ShadingType, VerticalAlign, Header, Footer, LevelFormat, TableLayoutType,
} = require('docx');

const NAVY = '0E2A47', CYAN = '0E7490', ICE = 'E6F4F8', MUTED = '5B7189', LINE = 'D5E0E9', INK = '12283F';
const FONT = 'IBM Plex Sans Arabic';
const W = 9906; // A4 content width in DXA with 1000 margins

// Text pieces: strings, or {t, ph:true} for placeholders, or {t, b, c, s}
function runs(parts, base = {}) {
  if (!Array.isArray(parts)) parts = [parts];
  return parts.map(p => {
    if (typeof p === 'string') p = { t: p };
    const size = (p.s || base.s || 10.5) * 2;
    const bold = p.b ?? base.b ?? false;
    return new TextRun({
      text: p.t, rightToLeft: true, bold, boldComplexScript: bold,
      size, sizeComplexScript: size,
      color: p.c || base.c || INK,
      font: { ascii: FONT, hAnsi: FONT, cs: FONT, eastAsia: FONT },
      highlight: p.ph ? 'yellow' : undefined,
    });
  });
}
const ph = t => ({ t, ph: true });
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
const logo = fs.readFileSync(require('path').join(__dirname, '../brand/logo-horizontal.png'));
const header = new Header({ children: [
  table([5200, W - 5200], [new TableRow({ children: [
    cell(new Paragraph({ bidirectional: true, alignment: AlignmentType.START, children: [
      new ImageRun({ type: 'png', data: logo, transformation: { width: 196, height: 64 } }) ] }), 5200, { borders: noBorders }),
    cell([
      P([{ t: 'عرض سعر', b: true, s: 20, c: NAVY }], { align: AlignmentType.END, after: 0, line: 260 }),
      P([{ t: 'QUOTATION  |  خدمات النقل البري', s: 8.5, c: CYAN, b: true }], { align: AlignmentType.END, after: 0 }),
    ], W - 5200, { borders: noBorders }),
  ] })], { borders: noBorders }),
  new Paragraph({ spacing: { after: 0 }, border: { bottom: { style: BorderStyle.SINGLE, size: 24, color: CYAN, space: 1 } }, children: [] }),
] });

// ===== footer: registration data
const footer = new Footer({ children: [
  new Paragraph({ spacing: { after: 40 }, border: { top: { style: BorderStyle.SINGLE, size: 12, color: NAVY, space: 4 } }, children: [] }),
  P([{ t: 'مؤسسة هوى نجد للنقليات', b: true, c: NAVY },
     '   |   السجل التجاري: 1010616305   |   الرقم الموحد: 7016425071   |   الرقم الضريبي: 310241783300003'],
    { align: AlignmentType.CENTER, s: 8, c: MUTED, after: 20 }),
  P(['الرياض - حي العارض - طريق الملك عبدالعزيز   |   الجوال وواتساب: 0550994799 - 0537262620   |   Info@hawaanajd.com   |   www.hawaanajd.com'],
    { align: AlignmentType.CENTER, s: 8, c: MUTED, after: 0 }),
] });

// ===== reference strip
const label = (t) => ({ t, c: MUTED, s: 9 });
const meta = table([2900, 4106, 2900], [new TableRow({ children: [
  cell(P([label('رقم العرض:  '), { t: 'HN-Q-2026-', b: true }, ph('001')], { after: 0 }), 2900, { fill: ICE }),
  cell(P([label('التاريخ:  '), ph('__ / __ / 2026م'), '  ', label('الموافق '), ph('__ / __ / 1448هـ')], { after: 0, s: 9.5 }), 4106, { fill: ICE }),
  cell(P([label('صلاحية العرض:  '), { t: '15 يوماً', b: true }, label('  من تاريخه')], { after: 0 }), 2900, { fill: ICE }),
] })]);

// ===== price table
const cw = [560, 3560, 1700, 1100, 1480, 1506];
const th = (t, w) => cell(P([{ t, b: true, c: 'FFFFFF', s: 9.5 }], { after: 0, align: AlignmentType.CENTER }), w, { fill: NAVY });
const td = (parts, w, o = {}) => cell(P(parts, { after: 0, s: 10, align: o.align || AlignmentType.CENTER, line: 280 }), w, o);
const priceRows = [
  new TableRow({ tableHeader: true, children: ['م', 'البيان', 'نوع الشاحنة', 'عدد الرحلات', 'سعر الرحلة (ريال)', 'الإجمالي (ريال)'].map((t, i) => th(t, cw[i])) }),
  new TableRow({ children: [
    td('1', cw[0]),
    cell([
      P([{ t: 'نقل ', b: true }, ph('[نوع الحمولة]'), { t: ' من نيوم إلى حائل', b: true }], { after: 40, s: 10, line: 280 }),
      P([{ t: 'التحميل: ', c: MUTED }, ph('[موقع التحميل في نيوم]')], { after: 20, s: 9, line: 260 }),
      P([{ t: 'التفريغ: ', c: MUTED }, ph('[موقع التفريغ في حائل]')], { after: 0, s: 9, line: 260 }),
    ], cw[1]),
    td([ph('[تريلا سطحة / لوبد]')], cw[2]), td([ph('[ ]')], cw[3]), td([ph('[ ]')], cw[4]), td([ph('[ ]')], cw[5]),
  ] }),
];
const totalRow = (t, val, strong) => new TableRow({ children: [
  cell(P([{ t, b: true, c: strong ? 'FFFFFF' : NAVY, s: 10 }], { after: 0, align: AlignmentType.END }), W - cw[5], { span: 5, fill: strong ? NAVY : ICE }),
  cell(P([val], { after: 0, align: AlignmentType.CENTER, b: true, s: 10.5 }), cw[5], { fill: strong ? 'CFFAFE' : undefined }),
] });
priceRows.push(totalRow('المجموع قبل الضريبة', ph('[ ]')), totalRow('ضريبة القيمة المضافة 15%', ph('[ ]')), totalRow('الإجمالي شاملاً الضريبة', ph('[ ]'), true));

// ===== signature block
const sign = table([5600, W - 5600], [new TableRow({ children: [
  cell([
    P([{ t: 'مؤسسة هوى نجد للنقليات', b: true, c: NAVY }], { after: 40 }),
    P(['المدير العام / فيصل مطلق ابوثنين السبيعي'], { after: 160 }),
    P([{ t: 'التوقيع:', c: MUTED, s: 9.5 }], { after: 0 }),
    P([''], { after: 250 }),
  ], 5600, { borders: noBorders, v: VerticalAlign.TOP }),
  cell([
    P([{ t: 'الختم', c: MUTED, s: 9.5 }], { align: AlignmentType.CENTER, after: 650 }),
  ], W - 5600, { borders: noBorders, v: VerticalAlign.TOP }),
] })], { borders: noBorders });

const bullet = (parts) => P(parts, { numbering: { reference: 'bul', level: 0 }, after: 50 });
const num = (parts) => P(parts, { numbering: { reference: 'num', level: 0 }, after: 50 });

const doc = new Document({
  creator: 'مؤسسة هوى نجد للنقليات', title: 'عرض سعر - نقل من نيوم إلى حائل',
  styles: { default: { document: { run: { font: { ascii: FONT, hAnsi: FONT, cs: FONT, eastAsia: FONT }, size: 21, sizeComplexScript: 21, rightToLeft: true } } } },
  numbering: { config: [
    { reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '■', alignment: AlignmentType.START,
      style: { run: { color: CYAN, size: 14 }, paragraph: { indent: { start: 360, hanging: 260 } } } }] },
    { reference: 'num', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START,
      style: { run: { color: CYAN, bold: true }, paragraph: { indent: { start: 360, hanging: 300 } } } }] },
  ] },
  sections: [{
    properties: { page: { margin: { top: 1950, bottom: 1200, left: 1000, right: 1000, header: 500, footer: 400 } } },
    headers: { default: header }, footers: { default: footer },
    children: [
      meta,
      P([''], { after: 60 }),
      P([{ t: 'السادة / ', b: true, s: 12 }, ph('[اسم الشركة]'), { t: '          المحترمين', b: true, s: 12 }], { after: 40 }),
      P([{ t: 'عناية: ', c: MUTED }, ph('[اسم المسؤول ومنصبه]')], { after: 140 }),
      P('السلام عليكم ورحمة الله وبركاته، وبعد،', { after: 120 }),
      new Paragraph({ bidirectional: true, spacing: { after: 140 }, shading: { type: ShadingType.CLEAR, color: 'auto', fill: ICE },
        border: { right: { style: BorderStyle.SINGLE, size: 24, color: CYAN, space: 6 } },
        children: runs([{ t: 'الموضوع: ', b: true, c: NAVY }, { t: 'عرض سعر لنقل حمولات من نيوم إلى حائل', b: true, c: CYAN }], { s: 11 }) }),
      P(['إشارة إلى طلبكم بتاريخ ', ph('__ / __ / 2026م'), ' بشأن نقل حمولاتكم من نيوم إلى حائل، يسرّ مؤسسة هوى نجد للنقليات أن تقدم لكم عرض السعر التالي، آملين أن ينال رضاكم:'],
        { after: 160, line: 320, align: AlignmentType.BOTH }),

      table(cw, priceRows),
      P([{ t: 'المبلغ الإجمالي كتابةً: ', b: true }, ph('[ ]'), ' ريال سعودي فقط لا غير.'], { before: 100, after: 60 }),

      heading('نطاق الخدمة'),
      bullet('توفير الشاحنات المناسبة للحمولة بحالة فنية جيدة، مع سائقين مؤهلين يحملون رخصاً وتصاريح سارية.'),
      bullet('النقل من موقع التحميل في نيوم حتى موقع التفريغ في حائل، مع متابعة الرحلة والتواصل مع مسؤول الشحنة حتى التسليم.'),
      bullet(['تأمين البضاعة أثناء النقل: ', ph('[مشمول / غير مشمول]'), '.']),

      heading('الشروط والأحكام'),
      num('الأسعار بالريال السعودي، وضريبة القيمة المضافة 15% موضحة في الجدول أعلاه.'),
      num('التحميل والتفريغ على مسؤولية العميل وتجهيزه، ما لم يُتفق كتابياً على غير ذلك.'),
      num('يوفر العميل تصاريح دخول الشاحنات والسائقين إلى مواقع نيوم قبل موعد التحميل.'),
      num(['مدة الرحلة المتوقعة ', ph('[ ]'), ' أيام من تاريخ اكتمال التحميل.']),
      num(['يُحتسب مبلغ ', ph('[ ]'), ' ريال عن كل يوم انتظار للشاحنة يتجاوز ', ph('[24]'), ' ساعة في موقع التحميل أو التفريغ.']),
      num(['شروط الدفع: ', ph('[50% عند التعميد و50% بعد التسليم]'), '.']),
      num('يسري هذا العرض 15 يوماً من تاريخه، ويبدأ التنفيذ بعد استلام أمر التعميد أو توقيع العقد.'),

            P(['نأمل أن يحظى عرضنا بقبولكم، ولأي استفسار يسعدنا تواصلكم على الجوال وواتساب: ', { t: '0550994799 - 0537262620', b: true, c: CYAN }], { before: 140, after: 40 }),
      P([{ t: 'وتفضلوا بقبول فائق الاحترام والتقدير،،،', b: true }], { after: 100 }),
      sign,
      new Paragraph({ spacing: { before: 0, after: 0, line: 20, lineRule: 'exact' }, children: [new TextRun({ text: '', size: 2 })] }),
    ],
  }],
});

Packer.toBuffer(doc).then(b => { fs.writeFileSync(process.argv[2], b); console.log('ok'); });
