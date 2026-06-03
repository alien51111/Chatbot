const levels = ['debug', 'info', 'warn', 'error'];

function log(level, message, meta) {
  if (!levels.includes(level)) level = 'info';
  const entry = {
    level,
    time: new Date().toISOString(),
    msg: message,
    ...(meta && typeof meta === 'object' ? meta : {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }
}

module.exports = {
  logger: {
    debug: (meta, msg) => log('debug', msg ?? meta, typeof meta === 'object' && msg ? meta : undefined),
    info: (meta, msg) => log('info', msg ?? meta, typeof meta === 'object' && msg ? meta : undefined),
    warn: (meta, msg) => log('warn', msg ?? meta, typeof meta === 'object' && msg ? meta : undefined),
    error: (meta, msg) => log('error', msg ?? meta, typeof meta === 'object' && msg ? meta : undefined),
  },
};
