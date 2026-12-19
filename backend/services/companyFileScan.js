const net = require('node:net');

function mode(env = process.env) {
  if (env.COMPANY_CLAMD_PORT) return 'configured';
  return env.NODE_ENV === 'production' || env.COMPANY_SCAN_REQUIRED === 'true' ? 'blocked' : 'development';
}

// clamd INSTREAM. Only a loopback listener is permitted. No filesystem paths
// or externally supplied hosts are passed to the scanner.
async function scan(bytes, env = process.env) {
  const state = mode(env);
  if (state !== 'configured') return state;
  const port = Number(env.COMPANY_CLAMD_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return 'blocked';
  return new Promise(resolve => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    const finish = value => { clearTimeout(deadline); socket.destroy(); resolve(value); };
    const deadline = setTimeout(() => finish('blocked'), 10000);
    let response = '';
    socket.once('connect', () => {
      socket.write('zINSTREAM\0');
      for (let offset = 0; offset < bytes.length; offset += 65536) {
        const chunk = bytes.subarray(offset, offset + 65536);
        const count = Buffer.alloc(4);
        count.writeUInt32BE(chunk.length);
        socket.write(count);
        socket.write(chunk);
      }
      socket.write(Buffer.alloc(4));
    });
    socket.on('data', data => {
      response += data.toString();
      if (response.length > 1024) return finish('blocked');
      if (response.includes('\0')) {
        if (response === 'stream: OK\0') return finish('clean');
        finish(response.endsWith(' FOUND\0') ? 'rejected' : 'blocked');
      }
    });
    socket.once('error', () => finish('blocked'));
    socket.once('close', () => finish('blocked'));
  });
}

async function check(bytes, res) {
  const result = await scan(bytes);
  if (result === 'clean' || result === 'development') return true;
  const rejected = result === 'rejected';
  res.status(rejected ? 422 : 503).json({ success: false, message: rejected ?
    'The attachment was rejected by the scanner.' : 'File scanning is unavailable. Try again later.' });
  return false;
}
module.exports = { scan, mode, check };
