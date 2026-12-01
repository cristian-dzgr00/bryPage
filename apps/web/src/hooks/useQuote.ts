import { buildQuote, type Quote, type QuoteInput } from '@bryball/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { load, save } from '../lib/storage';

const KEY = 'bryball.quote.v1';

const DEFAULTS: Omit<QuoteInput, 'trm'> = {
  productUSD: 120,
  units: 1,
  category: 'moda',
  origin: 'US',
  weightLb: 4,
  stores: 1,
  urgent: false,
  frequent: false,
  commercial: false,
};

export interface QuoteState {
  input: QuoteInput;
  result: Quote;
  set: <K extends keyof QuoteInput>(key: K, value: QuoteInput[K]) => void;
}

/** Estado de la calculadora: cálculo instantáneo en el cliente con el mismo motor que usa la API. */
export function useQuote(serverTrm: number): QuoteState {
  const [input, setInput] = useState<QuoteInput>(() => ({ ...load(KEY, { ...DEFAULTS, trm: serverTrm }), urgent: false, frequent: false, commercial: false, origin: 'US' }));
  const trmEdited = useRef(false);

  useEffect(() => {
    if (!trmEdited.current) setInput((prev) => ({ ...prev, trm: serverTrm }));
  }, [serverTrm]);

  useEffect(() => {
    const t = setTimeout(() => save(KEY, input), 300);
    return () => clearTimeout(t);
  }, [input]);

  const set = useCallback(<K extends keyof QuoteInput>(key: K, value: QuoteInput[K]) => {
    if (key === 'trm') trmEdited.current = true;
    setInput((prev) => ({ ...prev, [key]: value }));
  }, []);


  const result = useMemo(() => buildQuote(sanitize(input)), [input]);

  return { input, result, set };
}

function sanitize(i: QuoteInput): QuoteInput {
  const num = (v: number, min: number) => (Number.isFinite(v) && v >= min ? v : min);
  return {
    ...i,
    productUSD: num(i.productUSD, 0),
    units: Math.round(num(i.units, 1)),
    weightLb: num(i.weightLb, 0.1),
    stores: Math.round(num(i.stores, 1)),
    trm: num(i.trm, 1),
  };
}
