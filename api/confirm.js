'use strict';
/* /api/confirm — AI second opinion on a trade. Not set up on this server yet: it answers configured:false,
   and the desk then uses its own local rule check (labelled "Local rules" in the AI panel).
   An AI provider can be added here later; it must never be able to skip the risk checks. */
const { send } = require('../lib/http');
const NOTE = 'AI review is not set up on this server. The desk uses its local rule check instead.';
module.exports = function handler(req, res) {
  if (req.method === 'GET') return send(res, 200, { configured: false, model: null, note: NOTE });
  return send(res, 503, { error: NOTE });
};
