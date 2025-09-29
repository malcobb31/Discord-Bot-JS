// services/TimeHelper.js

function isInTimeframe() {
  const now = new Date();
  // Convert UTC → IST (+5:30)
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utc + 5.5 * 60 * 60000);

  const hour = ist.getHours();
  const minute = ist.getMinutes();
  const currentMinutes = hour * 60 + minute;

  // Allowed punch-in: 11:30 PM → 2:00 AM IST
  // Note: 23:30 → 23*60 + 30 = 1410, 02:00 → 2*60 = 120
  // Since the time passes midnight, we handle it separately
  return currentMinutes >= 1410 || currentMinutes <= 1120;
}

// Late detection: define late as after midnight but before end
function isLate() {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utc + 5.5 * 60 * 60000);

  const hour = ist.getHours();
  const minute = ist.getMinutes();
  const currentMinutes = hour * 60 + minute;

  // Consider late if after midnight (00:00) till 2:00 AM
  return currentMinutes > 0 && currentMinutes <= 120;
}

function getWindowString() {
  return "11:30 PM – 02:00 AM IST";
}

module.exports = { isInTimeframe, isLate, getWindowString };
