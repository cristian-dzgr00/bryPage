export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export const usd = (n: number): string =>
  `${n < 0 ? '−' : ''}USD ${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(n))}`;

/** Límite en UVT (pesos) expresado en dólares con la TRM de referencia. */
export const uvtToUSD = (uvtLimit: number, uvt: number, trm: number): number => Math.floor((uvtLimit * uvt) / trm);

export const cop = (n: number): string =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);
