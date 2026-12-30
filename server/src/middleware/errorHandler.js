export function notFound(_req, res) {
  res.status(404).json({ message: 'Requested API endpoint not found.' });
}

export function errorHandler(err, _req, res, _next) {
  if (err.name === 'ZodError') {
    return res.status(400).json({
      message: 'Validation failed.',
      errors: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({ message: err.message });
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({ message: `A record with this ${field} already exists.` });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid resource identifier.' });
  }
  console.error('[Error]', err.message);
  const status = err.statusCode || err.status || 500;
  res.status(status).json({
    message: status < 500 ? err.message : 'An unexpected server error occurred.',
  });
}
