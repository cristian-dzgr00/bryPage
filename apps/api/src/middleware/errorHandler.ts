import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { CategoryError } from '../repositories/subcategoriesRepository';

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'not_found', message: 'Ruta no encontrada' });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'validation_error',
      message: 'Revisa los datos enviados',
      issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }
  if (err instanceof CategoryError) {
    res.status(err.status).json({ error: err.code, message: err.message });
    return;
  }
  if (err?.name === 'MulterError') {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Cada imagen debe pesar máximo 5 MB.' : 'No se pudieron subir las imágenes.';
    res.status(400).json({ error: 'upload_error', message: msg });
    return;
  }
  if (err?.status === 404 && err?.expose) {
    res.status(404).json({ error: 'not_found', message: 'Archivo no encontrado' });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'invalid_json', message: 'El cuerpo no es JSON válido' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'internal_error', message: 'Error interno del servidor' });
};
