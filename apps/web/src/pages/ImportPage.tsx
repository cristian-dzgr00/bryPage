import type { Category } from '@bryball/core';
import { useCallback, useState } from 'react';
import { Categories } from '../components/Categories';
import { Faq } from '../components/Faq';
import { Hero } from '../components/Hero';
import { HowItWorks } from '../components/HowItWorks';
import { QuoteSection } from '../components/QuoteSection';
import type { Prefill } from '../components/QuoteRequest';
import { Stores } from '../components/Stores';
import { TaxGuide } from '../components/TaxGuide';
import { WhyBryBall } from '../components/WhyBryBall';
import type { CategoryTile } from '../content/site';
import { usePageMeta } from '../hooks/usePageMeta';
import { useQuote } from '../hooks/useQuote';
import { useSite } from '../state/site';

/** Importaciones a pedido: la landing con el cotizador, el proceso y los impuestos. */
export function ImportPage() {
  usePageMeta(
    'Importar a pedido · BryBall Importaciones',
    'Cotiza cualquier producto de tiendas de Estados Unidos con envío a Colombia: precio final con tarifa, envío e impuestos antes de pagar.',
  );
  const { trm } = useSite();
  const quote = useQuote(trm);
  const [prefill, setPrefill] = useState<Prefill>({ nonce: 0 });

  const pickStore = useCallback((store: string) => {
    setPrefill((p) => ({ store, productType: undefined, nonce: p.nonce + 1 }));
    document.getElementById('solicitud')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const { set } = quote;
  const pickCategory = useCallback(
    (tile: CategoryTile) => {
      set('category', tile.calc as Category);
      setPrefill((p) => ({ store: p.store, productType: tile.title, nonce: p.nonce + 1 }));
    },
    [set],
  );

  return (
    <>
      <Hero />
      <Stores onPick={pickStore} />
      <Categories onPick={pickCategory} />
      <HowItWorks />
      <WhyBryBall />
      <QuoteSection state={quote} prefill={prefill} />
      <TaxGuide trm={trm} />
      <Faq />
    </>
  );
}
