const router = require('express').Router();
const MealCheckIn = require('../models/MealCheckIn');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

// Helper: get today's date string in IST as "YYYY-MM-DD"
function todayIST() {
  const now = new Date();
  const ist = new Date(now.getTime() + (5.5 * 60 * 60 * 1000));
  return ist.toISOString().slice(0, 10);
}

// ===== SCAN QR - Mark meal as taken =====
// Called when a hostel student scans the QR code for a meal
// The QR code URL is: GET /api/meals/scan/:meal?token=JWT_TOKEN
router.get('/scan/:meal', async (req, res) => {
  const { meal } = req.params;
  const { token } = req.query;

  if (!['breakfast', 'lunch', 'dinner'].includes(meal)) {
    return res.status(400).send(renderResult('error', 'Invalid meal type.'));
  }

  if (!token) {
    return res.status(401).send(renderResult('error', 'Please log in first to scan this QR code.'));
  }

  let decoded;
  try {
    const jwt = require('jsonwebtoken');
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (e) {
    return res.status(401).send(renderResult('error', 'Session expired. Please log in again.'));
  }

  const today = todayIST();
  const mealLabel = meal.charAt(0).toUpperCase() + meal.slice(1);

  try {
    // Check if already checked in
    const existing = await MealCheckIn.findOne({ userId: decoded.id, meal, date: today });
    if (existing) {
      const time = existing.scannedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      return res.send(renderResult('already', `You already collected ${mealLabel} today at ${time}.`, decoded.name, mealLabel, today));
    }

    // Mark as taken
    await MealCheckIn.create({
      userId:   decoded.id,
      messId:   decoded.messId || 'N/A',
      userName: decoded.name,
      meal,
      date:     today,
    });

    return res.send(renderResult('success', `${mealLabel} marked as collected!`, decoded.name, mealLabel, today));
  } catch (err) {
    if (err.code === 11000) {
      // Duplicate key - race condition, treat as already taken
      return res.send(renderResult('already', `You already collected ${mealLabel} today.`, decoded.name, mealLabel, today));
    }
    return res.status(500).send(renderResult('error', 'Server error. Please try again.'));
  }
});

// ===== GET today's meal check-ins (admin) =====
router.get('/today', adminMiddleware, async (req, res) => {
  try {
    const today = todayIST();
    const checkins = await MealCheckIn.find({ date: today }).sort({ scannedAt: -1 });
    res.json(checkins);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== GET check-in stats for a date (admin) =====
router.get('/stats/:date', adminMiddleware, async (req, res) => {
  try {
    const { date } = req.params;
    const stats = await MealCheckIn.aggregate([
      { $match: { date } },
      { $group: { _id: '$meal', count: { $sum: 1 } } }
    ]);
    const result = { breakfast: 0, lunch: 0, dinner: 0 };
    stats.forEach(s => { result[s._id] = s.count; });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== HTML response page shown after QR scan =====
function renderResult(type, message, name = '', meal = '', date = '') {
  const colors = { success: '#10b981', already: '#f59e0b', error: '#ef4444' };
  const icons  = { success: '✅', already: '⚠️', error: '❌' };
  const color  = colors[type] || '#ef4444';
  const icon   = icons[type] || '❌';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>PCCOER Canteen - Meal Check-in</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', sans-serif;
      background: #f9f7f4;
      min-height: 100vh;
      display: flex; align-items: center; justify-content: center;
      padding: 20px;
    }
    .card {
      background: white;
      border-radius: 20px;
      padding: 36px 28px;
      max-width: 360px; width: 100%;
      text-align: center;
      box-shadow: 0 4px 30px rgba(0,0,0,0.1);
    }
    .icon { font-size: 4rem; margin-bottom: 16px; }
    .badge {
      display: inline-block;
      background: ${color}22;
      color: ${color};
      border: 2px solid ${color};
      border-radius: 30px;
      padding: 6px 20px;
      font-size: 0.85rem;
      font-weight: 700;
      margin-bottom: 16px;
    }
    h2 { font-size: 1.3rem; margin-bottom: 10px; color: #1a1a2e; }
    p  { font-size: 0.9rem; color: #6b7280; line-height: 1.6; }
    .info { background: #f3f4f6; border-radius: 12px; padding: 14px; margin: 20px 0; text-align: left; }
    .info-row { display: flex; justify-content: space-between; font-size: 0.85rem; padding: 4px 0; }
    .info-row span:first-child { color: #6b7280; }
    .info-row span:last-child  { font-weight: 700; color: #1a1a2e; }
    .logo { color: #e85d04; font-size: 1.1rem; font-weight: 900; margin-bottom: 20px; display: block; }
    a.btn {
      display: inline-block;
      margin-top: 16px;
      background: #e85d04;
      color: white;
      padding: 10px 24px;
      border-radius: 10px;
      font-weight: 700;
      text-decoration: none;
      font-size: 0.9rem;
    }
  </style>
</head>
<body>
  <div class="card">
    <span class="logo">🍽️ PCCOER Smart Canteen</span>
    <div class="icon">${icon}</div>
    <div class="badge">${type === 'success' ? 'Check-in Successful' : type === 'already' ? 'Already Collected' : 'Error'}</div>
    <h2>${message}</h2>
    ${name || meal ? `
    <div class="info">
      ${name ? `<div class="info-row"><span>Student</span><span>${name}</span></div>` : ''}
      ${meal ? `<div class="info-row"><span>Meal</span><span>${meal}</span></div>` : ''}
      ${date ? `<div class="info-row"><span>Date</span><span>${date}</span></div>` : ''}
    </div>` : ''}
    <p>${type === 'success' ? 'Your meal has been recorded. Enjoy your food!' : type === 'already' ? 'Each meal can only be collected once per day.' : 'Please contact the canteen staff for help.'}</p>
    <a class="btn" href="javascript:window.close()">Close</a>
  </div>
</body>
</html>`;
}

module.exports = router;
