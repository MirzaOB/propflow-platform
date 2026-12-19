const clients = new Set();

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.query?.token) {
    return String(req.query.token).trim();
  }
  return null;
}

function addClient(req, res, verifyToken) {
  const token = extractToken(req);
  const user = token && verifyToken ? verifyToken(token) : null;
  if (!user) {
    return res.status(401).json({ error: 'Authentication required for SSE' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(': connected\n\n');
  const client = {
    res,
    userId: Number(user.id),
    role: user.role,
    ownerId: user.owner_id ? Number(user.owner_id) : null,
  };
  clients.add(client);

  const heartbeat = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': heartbeat\n\n');
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(client);
  });
}

function matchesScope(client, data) {
  if (!data || typeof data !== 'object') return true;
  if (data.user_id && !data.owner_id && !data.property_id) {
    return client.userId === Number(data.user_id);
  }
  if (data.owner_id) {
    const targetOwnerId = Number(data.owner_id);
    if (client.role === 'owner') return client.userId === targetOwnerId;
    if (client.ownerId) return client.ownerId === targetOwnerId;
  }
  if (data.tenant_id && client.role === 'tenant') {
    return client.userId === Number(data.tenant_id);
  }
  return true;
}

function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of clients) {
    if (!client.res.writableEnded && matchesScope(client, data)) {
      client.res.write(payload);
    }
  }
}

module.exports = {
  clients,
  addClient,
  broadcast,
};
