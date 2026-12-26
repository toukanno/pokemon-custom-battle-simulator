const { routeApi } = require('../src/battleApi');

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const { statusCode, payload } = routeApi(req.method, pathname, body);
    return res.status(statusCode).json(payload);
  } catch (error) {
    const statusCode = error instanceof SyntaxError ? 400 : 500;
    return res.status(statusCode).json({
      error: statusCode === 400 ? 'Invalid JSON body' : 'Internal server error',
    });
  }
};
