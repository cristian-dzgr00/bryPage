import { esCiudadDe, STORE_CATEGORIES, type StoreCategory } from '@bryball/core';
import { CATEGORIES, type Category } from '@bryball/core';
import { z } from 'zod';

const categoryKeys = Object.keys(CATEGORIES) as [Category, ...Category[]];

export const QuoteInputSchema = z.object({
  productUSD: z.number().positive().max(100_000),
  units: z.number().int().min(1).max(500),
  category: z.enum(categoryKeys),
  origin: z.enum(['US', 'OTRO']),
  weightLb: z.number().positive().max(1000),
  stores: z.number().int().min(1).max(20).default(1),
  urgent: z.boolean().default(false),
  frequent: z.boolean().default(false),
  commercial: z.boolean().default(false),
  trm: z.number().positive().max(20_000),
});

const text = (max: number) => z.string().trim().max(max).optional().default('');

export const LeadSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    contact: text(120),
    productUrl: z
      .union([z.literal(''), z.url({ protocol: /^https?$/ }).max(500)])
      .optional()
      .default(''),
    productName: text(160),
    store: text(80),
    refPrice: z.number().positive().max(100_000).optional(),
    quantity: z.number().int().min(1).max(500).optional(),
    size: text(40),
    color: text(40),
    variant: text(80),
    notes: text(1000),
    quote: QuoteInputSchema.optional(),
  })
  .refine((d) => d.productUrl !== '' || d.productName !== '', {
    message: 'Agrega el enlace o el nombre del producto',
    path: ['productUrl'],
  });

export type LeadInput = z.infer<typeof LeadSchema>;

// ── Tienda ──────────────────────────────────────────────
const categoryIds = STORE_CATEGORIES.map((c) => c.id) as [StoreCategory, ...StoreCategory[]];
const imagePath = z.string().regex(/^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/, 'Imagen no válida');

export const ProductInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  brand: z.string().trim().min(1).max(60),
  category: z.enum(categoryIds),
  subcategoryId: z.number().int().positive().nullable().default(null),
  description: z.string().trim().max(3000).default(''),
  priceUSD: z.number().positive().max(100_000),
  compareAtUSD: z.number().positive().max(100_000).nullable().default(null),
  images: z.array(imagePath).max(8).default([]),
  sizes: z
    .array(z.object({ label: z.string().trim().min(1).max(20), stock: z.number().int().min(0).max(100_000) }))
    .min(1, 'Agrega al menos una talla (usa "Única" si no aplica)')
    .max(40),
  colors: z.array(z.string().trim().min(1).max(30)).max(20).default([]),
  isNew: z.boolean().default(false),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
  slug: z.string().trim().max(80).optional(),
});

export const ProductQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z
    .string()
    .trim()
    .max(200)
    .transform((v) => [...new Set(v.split(',').map((s) => s.trim()).filter(Boolean))])
    .pipe(z.array(z.enum(categoryIds)).max(categoryIds.length))
    .optional(),
  sub: z
    .string()
    .trim()
    .max(400)
    .transform((v) => [...new Set(v.split(',').map((s) => Number(s.trim())).filter((n) => n > 0))])
    .pipe(z.array(z.number().int().positive()).max(100))
    .optional(),
  brand: z.string().trim().max(60).optional(),
  size: z.string().trim().max(20).optional(),
  min: z.coerce.number().min(0).optional(),
  max: z.coerce.number().min(0).optional(),
  sort: z.enum(['new', 'price-asc', 'price-desc']).optional(),
  featured: z
    .enum(['1', 'true'])
    .transform(() => true)
    .optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const CheckoutSchema = z.object({
  items: z
    .array(z.object({ productId: z.number().int().positive(), size: z.string().trim().min(1).max(20), qty: z.number().int().min(1).max(20) }))
    .min(1)
    .max(50),
  customer: z
    .object({
      name: z.string().trim().min(3).max(100),
      email: z.email().max(120),
      phone: z.string().trim().regex(/^[0-9+\s()-]{7,20}$/, 'Teléfono no válido'),
      documentId: z.string().trim().max(20).optional().default(''),
      department: z.string().trim().min(2).max(60),
      city: z.string().trim().min(2).max(60),
      address: z.string().trim().min(5).max(160),
      notes: z.string().trim().max(500).optional().default(''),
    })
    .refine((c) => esCiudadDe(c.department, c.city), { message: 'Elige un departamento y una ciudad de la lista', path: ['city'] }),
});

export const LoginSchema = z.object({ email: z.email().max(120), password: z.string().min(1).max(200) });
export const SettingsSchema = z.object({ trm: z.number().min(1000).max(20_000) });

export const SubcategoryInputSchema = z.object({
  type: z.enum(categoryIds),
  name: z.string().trim().min(2, 'Escribe un nombre de al menos 2 letras').max(40),
});
export const SubcategoryRenameSchema = z.object({ name: SubcategoryInputSchema.shape.name });

// ── Cuentas de clientes ─────────────────────────────────
const email = z.email('Correo no válido').max(120).transform((v) => v.trim().toLowerCase());
const password = z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(100);
const phone = z.string().trim().regex(/^[0-9+\s()-]{7,20}$/, 'Teléfono no válido');

export const RegisterSchema = z.object({
  name: z.string().trim().min(3, 'Escribe tu nombre completo').max(100),
  email,
  phone: z.union([z.literal(''), phone]).optional().default(''),
  password,
});
export const CustomerLoginSchema = z.object({ email, password: z.string().min(1).max(100) });
export const ProfileSchema = z.object({
  name: z.string().trim().min(3).max(100),
  phone: z.union([z.literal(''), phone]).default(''),
  documentId: z.string().trim().max(20).default(''),
  department: z.string().trim().max(60).default(''),
  city: z.string().trim().max(60).default(''),
  address: z.string().trim().max(160).default(''),
}).refine((p) => (!p.department && !p.city) || esCiudadDe(p.department, p.city), { message: 'Elige un departamento y una ciudad de la lista', path: ['city'] });
export const CartSchema = z.object({
  items: z
    .array(z.object({ productId: z.number().int().positive(), size: z.string().trim().min(1).max(20), qty: z.number().int().min(1).max(20) }))
    .max(50),
});

// ── Usuarios del panel ──────────────────────────────────
const adminPassword = z.string().min(10, 'La contraseña debe tener al menos 10 caracteres').max(100);
const adminRole = z.enum(['owner', 'staff']);
export const AdminUserCreateSchema = z.object({
  name: z.string().trim().min(2, 'Escribe el nombre').max(80),
  email: z.email('Correo no válido').max(120).transform((v) => v.trim().toLowerCase()),
  role: adminRole.default('staff'),
  password: adminPassword,
});
export const AdminUserUpdateSchema = z.object({ name: z.string().trim().min(2).max(80), role: adminRole, active: z.boolean() });
export const AdminPasswordSchema = z.object({ password: adminPassword });
export const MyEmailSchema = z.object({
  email: z.email('Correo no válido').max(120).transform((v) => v.trim().toLowerCase()),
  currentPassword: z.string().min(1).max(100),
});
export const MyPasswordSchema = z.object({ currentPassword: z.string().min(1).max(100), newPassword: adminPassword });
export const ForgotSchema = z.object({ email: z.email('Correo no válido').max(120).transform((v) => v.trim().toLowerCase()) });
export const ResetSchema = z.object({ token: z.string().min(20).max(200), password: adminPassword });
