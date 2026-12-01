import type { Category } from '@bryball/core';
import type { IconName } from '../components/Icon';

/**
 * Contenido editable del sitio.
 * Solo datos reales de BryBall: lo que falta está en `null` y su enlace no se muestra hasta completarlo.
 */
export const SITE = {
  brand: 'BryBall',
  brandFull: 'BryBall Importaciones',
  description:
    'Compramos por ti en tiendas de Estados Unidos y te lo enviamos a Colombia, con el precio final calculado antes de pagar.',
  whatsapp: '573203607478' as string | null,
  whatsappDisplay: '+57 320 360 7478',
  /** Pendientes: agrega aquí los datos reales para que aparezcan en la página. */
  email: null as string | null,
  instagram: 'https://www.instagram.com/bryballimportacionesjr/' as string | null,
  facebook: 'https://www.facebook.com/profile.php?id=61573947734951' as string | null,
  tiktok: 'https://www.tiktok.com/@bryballimportacionesjr' as string | null,
  city: 'Villavicencio, Meta',
};

export const waLink = (text: string): string | null =>
  SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}` : null;

/** Navegación de la página de importaciones (secciones dentro de /importar). */
export const NAV = [
  { href: '#tiendas', label: 'Tiendas' },
  { href: '#categorias', label: 'Categorías' },
  { href: '#como-funciona', label: 'Cómo funciona' },
  { href: '#cotizar', label: 'Cotizar' },
  { href: '#impuestos', label: 'Impuestos' },
  { href: '#preguntas', label: 'Preguntas' },
];

/** Navegación principal de la tienda. */
export const STORE_NAV = [
  { to: '/tienda', label: 'Tienda' },
  { to: '/tienda?categoria=sneakers', label: 'Sneakers' },
  { to: '/tienda?categoria=hombre', label: 'Hombre' },
  { to: '/tienda?categoria=mujer', label: 'Mujer' },
  { to: '/tienda?categoria=accesorios', label: 'Accesorios' },
  { to: '/tienda?categoria=tecnologia', label: 'Tecnología' },
  { to: '/tienda?categoria=belleza', label: 'Belleza' },
];

/** Tiendas de EE. UU. donde el cliente puede pedir que le compremos. Se muestran como nombre (sin logos de terceros). */
export const STORES = ['Nike', 'Adidas', 'Jordan', 'New Balance', 'Amazon', 'Apple', 'Best Buy', 'Sephora', 'Walmart', 'Target', 'eBay', 'GNC'];

export interface CategoryTile {
  id: string;
  title: string;
  text: string;
  icon: IconName;
  calc: Category;
}

/** Tipos de producto que se pueden cotizar (no es un catálogo con stock). */
export const CATEGORY_TILES: CategoryTile[] = [
  { id: 'sneakers', title: 'Sneakers', text: 'Tenis y calzado de las marcas que buscas, en tu talla.', icon: 'sneaker', calc: 'moda' },
  { id: 'ropa', title: 'Ropa y streetwear', text: 'Camisetas, buzos, gorras y prendas de temporada.', icon: 'shirt', calc: 'moda' },
  { id: 'tecnologia', title: 'Tecnología', text: 'Audífonos, consolas, accesorios y gadgets.', icon: 'headphones', calc: 'electronica' },
  { id: 'celulares', title: 'Celulares y tablets', text: 'Uno por envío, con el IMEI en la guía.', icon: 'phone', calc: 'celular' },
  { id: 'portatiles', title: 'Portátiles', text: 'Computadores personales hasta USD 2.000.', icon: 'laptop', calc: 'computador' },
  { id: 'belleza', title: 'Belleza y perfumes', text: 'Maquillaje, cuidado de la piel y fragancias.', icon: 'sparkle', calc: 'belleza' },
  { id: 'suplementos', title: 'Suplementos', text: 'Proteínas y vitaminas para uso personal.', icon: 'pill', calc: 'suplementos' },
  { id: 'relojes', title: 'Relojes y accesorios', text: 'Relojes, gafas, bolsos y joyería.', icon: 'watch', calc: 'lujo' },
];

export const STEPS: { title: string; text: string; icon: IconName }[] = [
  { title: 'Encuentra lo que quieres', text: 'Busca el producto en cualquier tienda de Estados Unidos y compártenos el enlace.', icon: 'link' },
  { title: 'Cotizamos por ti', text: 'Revisamos el producto y te enviamos el valor total: producto, tarifa, envío e impuestos.', icon: 'calculator' },
  { title: 'Gestionamos tu compra', text: 'Cuando confirmas, compramos el producto y gestionamos el envío a Colombia por courier.', icon: 'bag' },
  { title: 'Recibe tu producto', text: 'Te acompañamos hasta que el paquete llega, con su número de guía.', icon: 'box' },
];

export const BENEFITS: { title: string; text: string; icon: IconName }[] = [
  { title: 'Cotización antes de confirmar', text: 'Conoces el valor total antes de pagar: producto, tarifa, envío e impuestos de la DIAN.', icon: 'receipt' },
  { title: 'Cualquier tienda de EE. UU.', text: 'No dependes de un catálogo: si está en una tienda de Estados Unidos, lo cotizamos.', icon: 'globe' },
  { title: 'Asesoría personalizada', text: 'Te ayudamos con tallas, versiones y con cómo conviene armar el envío.', icon: 'user' },
  { title: 'Atención directa por WhatsApp', text: 'Hablas con una persona durante todo el proceso, de la cotización a la entrega.', icon: 'chat' },
];

export const FAQ = [
  {
    q: '¿Cómo se calcula la tarifa de BryBall?',
    a: 'El pedido estándar (compras de USD 50 a 200) cuesta USD 20. Los pedidos pequeños pagan menos y los grandes pagan un porcentaje del excedente. Electrónica, celulares y artículos de lujo llevan un recargo por la verificación extra.',
  },
  {
    q: '¿Cuándo pago impuestos?',
    a: 'Si tu compra vale USD 200 o menos, sale de EE. UU., tiene menos de 6 unidades y es para uso personal, no pagas arancel ni IVA. Por encima de USD 200 pagas 10% de arancel y 19% de IVA (cerca de 31% en total).',
  },
  {
    q: '¿Puedo traer un celular o un portátil?',
    a: 'Sí, hasta USD 2.000 por envío. Solo se permite un celular por envío y la guía debe llevar el IMEI. Celulares y tablets de hasta 22 UVT y computadores de hasta 50 UVT están excluidos de IVA, aunque pueden pagar arancel si superan USD 200.',
  },
  {
    q: '¿Y si mi compra supera USD 2.000?',
    a: 'La modalidad courier tiene un tope de USD 2.000 y 50 kg por envío. Escríbenos para revisar cómo dividir la compra en varios envíos.',
  },
  {
    q: '¿El total del cotizador es el precio final?',
    a: 'Es un estimado. El valor final depende del peso real del paquete y de lo que liquide el courier. Te confirmamos el precio final antes de comprar.',
  },
];
