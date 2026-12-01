import { buildQuote } from '@bryball/core';
import { Router } from 'express';
import { QuoteInputSchema } from '../schemas';

export function quoteRouter(): Router {
  const r = Router();
  r.post('/', (req, res) => {
    const input = QuoteInputSchema.parse(req.body);
    res.json(buildQuote(input));
  });
  return r;
}
