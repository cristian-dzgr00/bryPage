import { Router } from 'express';
import type { StoredOrder, OrdersRepository } from '../repositories/ordersRepository';
import { customerId } from '../middleware/customer';
import type { CustomersRepository } from '../repositories/customersRepository';
import { safeEqual } from '../services/auth';
import { integritySignature, mapBoldStatus, type BoldConfig, type FetchVoucher } from '../services/bold';
import { OrderError, type OrdersService } from '../services/orders';
import { CheckoutSchema } from '../schemas';

/** Datos del pedido que puede ver el comprador (sin token ni campos internos). */
export const publicOrder = (o: StoredOrder) => {
  const { accessToken: _t, stockApplied: _s, ...rest } = o;
  return rest;
};

export interface OrdersRouterDeps {
  service: OrdersService;
  orders: OrdersRepository;
  bold: BoldConfig | null;
  fetchVoucher: FetchVoucher | null;
  publicUrl: string;
  customers: CustomersRepository;
  customerKey: string;
  trm: () => number;
}

export function ordersRouter(d: OrdersRouterDeps): Router {
  const r = Router();

  r.post('/', (req, res) => {
    // Toda compra queda asociada a una cuenta de cliente
    const cid = customerId(req, d.customerKey);
    const account = cid ? d.customers.byId(cid) : null;
    if (!account) {
      res.status(401).json({ error: 'login_required', message: 'Inicia sesión o crea tu cuenta para pagar.' });
      return;
    }
    const { items, customer } = CheckoutSchema.parse(req.body);
    try {
      const order = d.service.create(items, { ...customer, email: account.email }, d.trm(), account.id);
      const amount = order.amountCOP;
      // Sin pasarela configurada el pedido queda registrado como pendiente de pago (se cobra por otro medio)
      if (!d.bold) {
        res.status(201).json({ order: publicOrder(order), token: order.accessToken, payment: null });
        return;
      }
      res.status(201).json({
        order: publicOrder(order),
        token: order.accessToken,
        payment: {
          provider: 'bold',
          apiKey: d.bold.apiKey,
          orderId: order.id,
          amount,
          currency: 'COP',
          description: `Pedido ${order.id} — BryBall Importaciones`,
          integritySignature: integritySignature(order.id, amount, 'COP', d.bold.secretKey),
          redirectionUrl: `${d.publicUrl.replace(/\/$/, '')}/pedido/${order.id}?t=${order.accessToken}`,
        },
      });
    } catch (err) {
      if (err instanceof OrderError) {
        res.status(409).json({ error: 'unavailable', message: err.message, items: err.details });
        return;
      }
      throw err;
    }
  });

  r.get('/:id', async (req, res) => {
    const order = d.orders.byId(String(req.params.id));
    const token = String(req.query.t ?? '');
    if (!order || !token || !safeEqual(token, order.accessToken)) {
      res.status(404).json({ error: 'not_found', message: 'Pedido no encontrado' });
      return;
    }
    // Mientras está pendiente, confirmamos con la API de Bold (la redirección no es una prueba de pago)
    if (order.status === 'pending' && d.fetchVoucher) {
      const v = await d.fetchVoucher(order.id);
      const status = mapBoldStatus(v?.status);
      if (status) {
        const updated = d.service.applyPayment(order.id, status, { boldTxId: v?.transactionId, paymentMethod: v?.paymentMethod });
        if (updated) {
          res.json(publicOrder(updated));
          return;
        }
      }
    }
    res.json(publicOrder(order));
  });

  return r;
}
