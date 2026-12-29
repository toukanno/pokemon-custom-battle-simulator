const { createServer } = require('../server');
const handler = require('../api/index');
const { TEAM } = require('./champions/helpers');

describe('the HTTP server', () => {
  let server;
  let base;
  beforeAll(async () => {
    server = createServer();
    await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(() => new Promise((resolve) => { server.close(resolve); }));

  const post = (path, body) => fetch(base + path, { method: 'POST', body });

  test('plays a match over HTTP', async () => {
    const started = await post('/api/champions/start', JSON.stringify({ team: TEAM }));
    expect(started.status).toBe(200);
    expect(started.headers.get('cache-control')).toBe('no-store');
    const { battleId } = await started.json();
    const turn = await post('/api/champions/turn', JSON.stringify({ battleId, action: { type: 'select', order: [0, 1, 2] } }));
    expect((await turn.json()).options.type).toBe('move');
  });

  test('answers bad requests without failing', async () => {
    expect((await post('/api/champions/start', '{')).status).toBe(400);
    expect((await post('/api/champions/start', '[]')).status).toBe(400);
    expect((await post('/api/champions/start', 'x'.repeat(1_000_001))).status).toBe(413);
    expect((await post('/api/champions/constructor', '{}')).status).toBe(404);
    expect((await fetch(`${base}/api/champions/start`)).status).toBe(404);
    expect((await fetch(`${base}/api/health`)).status).toBe(200);
    expect((await fetch(`${base}/`, { method: 'DELETE' })).status).toBe(405);
  });

  test('serves nothing outside the public files', async () => {
    for (const path of ['/server.js', '/package.json', '/..%2fpackage.json', '/src/champions/match.js']) {
      expect((await fetch(base + path)).status).toBe(404);
    }
  });
});

test('the Vercel function answers like the server', async () => {
  const call = async (request) => {
    const answer = { headers: {} };
    const response = {
      setHeader: (name, value) => { answer.headers[name] = value; },
      status: (code) => { answer.status = code; return response; },
      json: (payload) => { answer.payload = payload; return response; },
    };
    await handler(request, response);
    return answer;
  };
  expect(await call({ method: 'POST', url: '/api/champions/random-team', body: {} })).toMatchObject({ status: 200 });
  expect(await call({ method: 'POST', url: '/api/champions/start', body: '{' })).toMatchObject({ status: 400 });
  expect(await call({ method: 'POST', url: '/api/champions/turn', body: { battleId: 'x' } })).toMatchObject({ status: 400 });
});
