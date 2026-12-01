import { useEffect, useRef, useState } from 'react';
import type { BoldPayment } from '../../lib/api';

const LIB = 'https://checkout.bold.co/library/boldPaymentButton.js';

/**
 * Botón de pagos de Bold. Según su documentación, en React el script de la librería
 * debe insertarse después de que el script del botón (con sus atributos) esté en el DOM.
 */
export function BoldButton({ payment, customer }: { payment: BoldPayment; customer?: { email: string; fullName: string; phone: string } }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.innerHTML = '';
    const btn = document.createElement('script');
    const attrs: Record<string, string> = {
      'data-bold-button': 'dark-L',
      'data-api-key': payment.apiKey,
      'data-order-id': payment.orderId,
      'data-currency': payment.currency,
      'data-amount': String(payment.amount),
      'data-integrity-signature': payment.integritySignature,
      'data-description': payment.description.slice(0, 100),
      'data-redirection-url': payment.redirectionUrl,
    };
    if (customer) attrs['data-customer-data'] = JSON.stringify({ email: customer.email, fullName: customer.fullName, phone: customer.phone.replace(/\D/g, ''), dialCode: '+57' });
    Object.entries(attrs).forEach(([k, v]) => btn.setAttribute(k, v));
    el.appendChild(btn);

    document.querySelectorAll(`script[src="${LIB}"]`).forEach((s) => s.remove());
    const lib = document.createElement('script');
    lib.src = LIB;
    lib.async = true;
    lib.onerror = () => setFailed(true);
    document.head.appendChild(lib);
    return () => {
      el.innerHTML = '';
    };
  }, [payment, customer]);

  return (
    <>
      <div ref={box} className="bold-box" aria-label="Botón de pago de Bold" />
      {failed && (
        <p className="notice bad" role="alert">
          No se pudo cargar la pasarela de Bold. Revisa tu conexión y recarga la página.
        </p>
      )}
    </>
  );
}
