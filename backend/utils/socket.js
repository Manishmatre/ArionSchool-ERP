const { Server } = require('socket.io');

const { schoolAccess, accountDenial } = require('../services/schoolAccess');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { isSchoolTenantUser } = require('./tenantAccess');

let io;
const adminRoles = new Set(['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin']);
const eventRoles = {
  'visitor:checkin': ['security_staff'],
  'transport:telemetry': ['transport_manager'],
  'payment-verified': ['accountant'],
  'new-enrollment': ['admission_officer']
};
const idOf = (id) => String(id?._id || id || '');
const sessionFields = 'role franchise isActive tokenVersion';
const sameSession = (user, claims) => user?.isActive &&
  (claims.ver || 0) === (user.tokenVersion || 0) &&
  (!claims.exp || claims.exp * 1000 > Date.now()) &&
  (!isSchoolTenantUser(user) || Boolean(user.franchise));

const getAllowedOrigins = () => {
  const defaults = [
    'http://localhost:3000',
    'http://localhost:5173',
    'http://app.arionschool.com',
    'https://app.arionschool.com',
    'http://arionschool.com',
    'https://arionschool.com',
    'http://www.arionschool.com',
    'https://www.arionschool.com'
  ];

  if (process.env.FRONTEND_URL) {
    defaults.push(process.env.FRONTEND_URL);
  }

  if (process.env.SOCKET_CORS_ORIGINS) {
    return process.env.SOCKET_CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
  }

  return [...new Set(defaults)];
};

const initSocket = (server) => {
  const connectionLog = new Map();
  const MAX_CONNECTIONS_PER_MINUTE = 30;

  io = new Server(server, {
    cors: {
      origin: getAllowedOrigins(),
      methods: ['GET', 'POST'],
      credentials: true
    },
    pingTimeout: 60000,
    pingInterval: 25000,
    maxHttpBufferSize: 1e6
  });

  io.use(async (socket, next) => {
    const ip = socket.handshake.address || 'unknown';
    const now = Date.now();
    const windowKey = `${ip}:${Math.floor(now / 60000)}`;
    const count = (connectionLog.get(windowKey) || 0) + 1;
    connectionLog.set(windowKey, count);

    if (count > MAX_CONNECTIONS_PER_MINUTE) return next(new Error('Connection limit exceeded'));

    try {
      const claims = jwt.verify(socket.handshake.auth?.token, process.env.JWT_SECRET);
      const user = await User.findById(claims.id).select(sessionFields).lean();
      if (!sameSession(user, claims) || user.role === 'company_employee') return next(new Error('Sign in required'));
      if (user.role !== 'super_admin' && user.franchise && accountDenial(await schoolAccess(user.franchise), user.role)) {
        return next(new Error('School access unavailable'));
      }
      socket.data = { id: String(user._id), ver: claims.ver, exp: claims.exp };
      socket.join('user:' + user._id);
      if (user.role === 'super_admin') socket.join('platform');
      else if (isSchoolTenantUser(user)) socket.join('campus:' + user.franchise);
      next();
    } catch {
      next(new Error('Sign in required'));
    }
  });

  // Prune connection log every 5 minutes
  setInterval(() => {
    const cutoff = Math.floor(Date.now() / 60000) - 2;
    for (const key of connectionLog.keys()) {
      const minute = Number(key.split(':').pop());
      if (minute < cutoff) connectionLog.delete(key);
    }
  }, 5 * 60 * 1000).unref();

  return io;
};

// Revalidate candidates in one read per event, including existing connections
// whose credentials, permissions or campus may have changed since handshake.
async function deliver(event, payload, campus, userId) {
  if (!io) return;
  const target = userId ? io.to('user:' + userId) : io.to('platform');
  const sockets = await (campus && !userId ? target.to('campus:' + campus) : target).fetchSockets();
  if (!sockets.length) return;
  const users = await User.find({ _id: { $in: sockets.map(socket => socket.data.id) } })
    .select(sessionFields).lean();
  const byId = new Map(users.map(user => [String(user._id), user]));
  const accessByCampus = new Map();
  for (const socket of sockets) {
    const user = byId.get(socket.data.id);
    if (!sameSession(user, socket.data)) {
      socket.disconnect(true);
      continue;
    }
    if (user.role !== 'super_admin' && user.franchise) {
      const key = idOf(user.franchise);
      if (!accessByCampus.has(key)) accessByCampus.set(key, await schoolAccess(key));
      const access = accessByCampus.get(key);
      if (accountDenial(access, user.role)) {
        socket.disconnect(true);
        continue;
      }
      const feature = event.startsWith('attendance') ? 'attendance' : event.startsWith('exam-') ? 'exams' :
        event.startsWith('transport:') ? 'transport' : event === 'payment-verified' ? 'fees' : null;
      if (feature && access.flags[feature] === false) continue;
    }
    const allowed = userId ? socket.data.id === userId :
      user.role === 'super_admin' || (campus && idOf(user.franchise) === campus &&
        (adminRoles.has(user.role) || eventRoles[event]?.includes(user.role)));
    if (allowed) socket.emit(event, payload);
  }
}

const emitToCampus = (campus, event, payload) =>
  deliver(event, payload, idOf(campus)).catch(() => console.error('Could not deliver school notification'));
const emitToUser = (id, event, payload) => {
  if (idOf(id)) return deliver(event, payload, null, idOf(id))
    .catch(() => console.error('Could not deliver account notification'));
};

module.exports = { initSocket, emitToCampus, emitToUser };
