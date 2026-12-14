
import { AppError } from '../errors/AppError.js';

export function notFoundHandler(_req, _res, next) {
  next(new AppError(404, 'Adresa e kërkuar nuk u gjet.'));
}

export function errorHandler(err, _req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors && { errors: err.errors }),
    });
  }

  // Express decodes route parameters before ID validation can run.
  if (err instanceof URIError && err.status === 400) {
    return res.status(400).json({
      success: false,
      message: 'Adresa e kërkesës nuk është e vlefshme.',
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Formati JSON nuk është i vlefshëm.',
    });
  }

  if (err.type === 'entity.too.large') {
    return res.status(400).json({
      success: false,
      message: 'Përmbajtja e kërkesës është shumë e madhe.',
    });
  }

  if ([
    'encoding.unsupported',
    'charset.unsupported',
    'request.aborted',
    'request.size.invalid',
  ].includes(err.type)) {
    return res.status(400).json({
      success: false,
      message: 'Kërkesa nuk është e vlefshme.',
    });
  }

  console.error(err);

  return res.status(500).json({
    success: false,
    message: 'Ndodhi një gabim në server. Ju lutemi provoni përsëri.',
  });
}
