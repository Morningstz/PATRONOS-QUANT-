'use strict';
/* /api/ask — chat with the HQ agents. Not set up on this server yet: it answers configured:false so
   HQ shows that talking is unavailable instead of failing. */
const { send } = require('../lib/http');
const NOTE = 'Agent chat is not set up on this server yet.';
module.exports = function handler(req, res) {
  if (req.method === 'GET') return send(res, 200, { configured: false, note: NOTE });
  return send(res, 503, { error: NOTE });
};
