function errorHandler(err, req, res, next) {
  console.error('Unhandled error:', err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'An unexpected error occurred'
  });
}

module.exports = errorHandler;
