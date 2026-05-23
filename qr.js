const router = require('express').Router();
const QRCode = require('qrcode');
const { adminMiddleware, authMiddleware } = require('../middleware/auth');

// ===== GENERATE QR for a meal (admin views these, prints/displays them) =====
// The QR encodes a URL. When a student scans it with their phone,
// it opens the canteen app URL. The app reads the meal type from the URL
// and sends the student's JWT token to the backend to register the check-in.
//
// QR URL format: https://YOUR_DOMAIN/scan?meal=breakfast
// (the app adds the token automatically when the student is logged in)

router.get('/generate/:meal', adminMiddleware, async (req, res) => {
  const { meal } = req.params;
  if (!['breakfast', 'lunch', 'dinner'].includes(meal)) {
    return res.status(400).json({ error: 'Invalid meal. Use breakfast, lunch or dinner.' });
  }

  // The URL encoded in the QR — points to the frontend scan handler
  const baseUrl = process.env.FRONTEND_URL || `http://localhost:${process.env.PORT || 5000}`;
  const scanUrl = `${baseUrl}/scan.html?meal=${meal}`;

  try {
    const qrDataUrl = await QRCode.toDataURL(scanUrl, {
      width: 400,
      margin: 2,
      color: { dark: '#1a1a2e', light: '#ffffff' },
      errorCorrectionLevel: 'H',
    });
    res.json({ meal, url: scanUrl, qr: qrDataUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== GET all 3 QR codes at once (admin dashboard) =====
router.get('/all', adminMiddleware, async (req, res) => {
  const meals = ['breakfast', 'lunch', 'dinner'];
  const baseUrl = process.env.FRONTEND_URL || `http://localhost:${process.env.PORT || 5000}`;

  try {
    const result = {};
    for (const meal of meals) {
      const scanUrl = `${baseUrl}/scan.html?meal=${meal}`;
      result[meal] = await QRCode.toDataURL(scanUrl, {
        width: 400,
        margin: 2,
        color: { dark: '#1a1a2e', light: '#ffffff' },
        errorCorrectionLevel: 'H',
      });
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
