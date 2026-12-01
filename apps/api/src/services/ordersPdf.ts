import { existsSync } from 'node:fs';
import { ORDER_STATUS_LABEL } from '@bryball/core';
import PDFDocument from 'pdfkit';
import type { StoredOrder } from '../repositories/ordersRepository';

const RED = '#C8102E';
const INK = '#111111';
const MUTED = '#6b6b6b';
const LINE = '#e3e3e3';

const usd = (n: number) => `USD ${n.toLocaleString('es-CO', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
const fecha = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export interface BrandRow {
  orderId: string;
  createdAt: string;
  customer: string;
  product: string;
  size: string;
  qty: number;
  value: number;
  status: StoredOrder['status'];
}

/** Agrupa las líneas de todos los pedidos por marca (un pedido con varias marcas aparece en cada una). */
export function groupByBrand(orders: StoredOrder[]): { brand: string; rows: BrandRow[] }[] {
  const groups = new Map<string, { brand: string; rows: BrandRow[] }>();
  for (const o of orders) {
    for (const i of o.items) {
      const brand = i.brand.trim() || 'Sin marca';
      const key = brand.toLocaleLowerCase('es');
      if (!groups.has(key)) groups.set(key, { brand, rows: [] });
      groups.get(key)!.rows.push({
        orderId: o.id,
        createdAt: o.createdAt,
        customer: o.customer.name,
        product: i.name,
        size: i.size,
        qty: i.qty,
        value: i.unitUSD * i.qty,
        status: o.status,
      });
    }
  }
  return [...groups.values()]
    .map((g) => ({ ...g, rows: g.rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }))
    .sort((a, b) => a.brand.localeCompare(b.brand, 'es'));
}

const COLS = [
  { key: 'orderId', label: 'Pedido', w: 118 },
  { key: 'createdAt', label: 'Fecha', w: 100 },
  { key: 'customer', label: 'Cliente', w: 130 },
  { key: 'product', label: 'Producto', w: 172 },
  { key: 'size', label: 'Talla', w: 46 },
  { key: 'qty', label: 'Cant.', w: 38, right: true },
  { key: 'value', label: 'Valor', w: 70, right: true },
  { key: 'status', label: 'Estado', w: 96 },
] as const;

/** PDF horizontal con todos los pedidos organizados por marca. */
export function ordersByBrandPdf(orders: StoredOrder[], opts: { logoPath?: string | null; now?: Date } = {}): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36, bufferPages: true, info: { Title: 'Pedidos por marca · BryBall Importaciones', Author: 'BryBall Importaciones' } });
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

  const left = doc.page.margins.left;
  const width = doc.page.width - left - doc.page.margins.right;
  const bottom = () => doc.page.height - doc.page.margins.bottom - 24;
  const groups = groupByBrand(orders);

  // ── Encabezado ──
  if (opts.logoPath && existsSync(opts.logoPath)) doc.image(opts.logoPath, left, 30, { height: 44 });
  doc.fillColor(INK).font('Helvetica-Bold').fontSize(20).text('Pedidos por marca', left, 34, { width, align: 'right' });
  doc.fillColor(MUTED).font('Helvetica').fontSize(10).text(`BryBall Importaciones · generado el ${fecha((opts.now ?? new Date()).toISOString())}`, left, 58, { width, align: 'right' });

  const paid = orders.filter((o) => o.status === 'paid');
  const units = orders.reduce((s, o) => s + o.items.reduce((t, i) => t + i.qty, 0), 0);
  doc.y = 92;
  doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(2).strokeColor(RED).stroke();
  doc.y += 10;
  doc.fillColor(INK).font('Helvetica').fontSize(10.5).text(
    `${orders.length} ${orders.length === 1 ? 'pedido' : 'pedidos'} · ${units} ${units === 1 ? 'producto' : 'productos'} · ${groups.length} ${groups.length === 1 ? 'marca' : 'marcas'} · ` +
      `${paid.length} ${paid.length === 1 ? 'pagado' : 'pagados'} por ${usd(paid.reduce((s, o) => s + o.totalUSD, 0))}`,
    left,
    doc.y,
    { width },
  );
  doc.y += 14;

  if (!groups.length) {
    doc.moveDown(2).fillColor(MUTED).fontSize(12).text('Todavía no hay pedidos.', { width, align: 'center' });
  }

  const tableHeader = () => {
    let x = left;
    const y = doc.y;
    doc.rect(left, y, width, 20).fill('#f4f4f4');
    doc.fillColor(MUTED).font('Helvetica-Bold').fontSize(8.5);
    for (const c of COLS) {
      doc.text(c.label.toUpperCase(), x + 5, y + 6, { width: c.w - 10, align: 'right' in c && c.right ? 'right' : 'left', lineBreak: false });
      x += c.w;
    }
    doc.y = y + 22;
  };

  for (const g of groups) {
    const qty = g.rows.reduce((s, r) => s + r.qty, 0);
    const total = g.rows.reduce((s, r) => s + r.value, 0);
    const paidTotal = g.rows.filter((r) => r.status === 'paid').reduce((s, r) => s + r.value, 0);
    if (doc.y + 70 > bottom()) doc.addPage();
    doc.y += 12;
    const y = doc.y;
    doc.rect(left, y, 4, 18).fill(RED);
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(14).text(g.brand, left + 12, y + 1, { lineBreak: false });
    doc
      .fillColor(MUTED)
      .font('Helvetica')
      .fontSize(10)
      .text(`${qty} ${qty === 1 ? 'producto' : 'productos'} · ${usd(total)} · pagado ${usd(paidTotal)}`, left, y + 4, { width, align: 'right' });
    doc.y = y + 26;
    tableHeader();

    doc.font('Helvetica').fontSize(9);
    for (const r of g.rows) {
      const cells: Record<(typeof COLS)[number]['key'], string> = {
        orderId: r.orderId,
        createdAt: fecha(r.createdAt),
        customer: r.customer,
        product: r.product,
        size: r.size,
        qty: String(r.qty),
        value: usd(r.value),
        status: ORDER_STATUS_LABEL[r.status],
      };
      const h = Math.max(...COLS.map((c) => doc.heightOfString(cells[c.key], { width: c.w - 10 }))) + 10;
      if (doc.y + h > bottom()) {
        doc.addPage();
        doc.fillColor(INK).font('Helvetica-Bold').fontSize(11).text(`${g.brand} (continuación)`, left, doc.y);
        doc.y += 6;
        tableHeader();
        doc.font('Helvetica').fontSize(9);
      }
      const y0 = doc.y;
      let x = left;
      for (const c of COLS) {
        const color = c.key === 'status' ? (r.status === 'paid' ? '#11753a' : r.status === 'pending' ? '#7a5300' : RED) : c.key === 'orderId' ? INK : '#333333';
        doc.fillColor(color).font(c.key === 'orderId' ? 'Courier-Bold' : 'Helvetica').fontSize(9);
        doc.text(cells[c.key], x + 5, y0 + 5, { width: c.w - 10, align: 'right' in c && c.right ? 'right' : 'left' });
        x += c.w;
      }
      doc.y = y0 + h;
      doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(0.6).strokeColor(LINE).stroke();
    }
  }

  // Numeración de páginas
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc
      .fillColor(MUTED)
      .font('Helvetica')
      .fontSize(8.5)
      .text(`Página ${i + 1} de ${range.count}`, left, doc.page.height - doc.page.margins.bottom - 10, { width, align: 'right', lineBreak: false });
  }
  doc.end();
  return done;
}
