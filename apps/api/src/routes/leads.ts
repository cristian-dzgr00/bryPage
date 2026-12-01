import { buildQuote } from '@bryball/core';
import { Router } from 'express';
import type { LeadsRepository } from '../repositories/leadsRepository';
import { LeadSchema } from '../schemas';

export function leadsRouter(repo: LeadsRepository, whatsappNumber: string): Router {
  const r = Router();

  r.post('/', async (req, res) => {
    const { quote: quoteInput, ...data } = LeadSchema.parse(req.body);
    const quote = quoteInput ? buildQuote(quoteInput) : undefined;
    const lead = await repo.create({ ...data, quote });

    const line = (label: string, v?: string | number) => `${label}: ${v === undefined || v === '' ? '—' : v}`;
    const summary = [
      'Hola BryBall, quiero solicitar una cotización para importar este producto.',
      '',
      line('Nombre', lead.name),
      line('Producto', lead.productName),
      line('Enlace', lead.productUrl),
      line('Tienda', lead.store),
      line('Precio de referencia', lead.refPrice !== undefined ? `USD ${lead.refPrice}` : undefined),
      line('Cantidad', lead.quantity),
      line('Talla', lead.size),
      line('Color', lead.color),
      line('Variante', lead.variant),
      line('Comentarios', lead.notes),
      quote ? `\nEstimado: USD ${quote.totals.totalUSD}` : '',
      `Referencia: ${lead.id.slice(0, 8)}`,
    ]
      .filter((x) => x !== '')
      .join('\n');

    res.status(201).json({
      id: lead.id,
      whatsappUrl: `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(summary)}`,
    });
  });

  return r;
}
