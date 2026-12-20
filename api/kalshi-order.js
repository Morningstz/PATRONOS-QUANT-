'use strict';
/* /api/kalshi-order — prediction-market trading is switched OFF on purpose.
   Kalshi trading needs a licensing check for Indonesia first (Bappebti/OJK), so this endpoint
   only reports that it is not configured and refuses every order. Read-only data is in /api/kalshi. */
const { send } = require('../lib/http');
const NOTE = 'Prediction-market trading is turned off. Markets are read-only; use paper positions.';
module.exports = function handler(req, res) {
  if (req.method === 'GET') return send(res, 200, { configured: false, demo: true, maxContracts: 0, note: NOTE });
  return send(res, 403, { error: NOTE });
};
