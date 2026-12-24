const DAY = 86400000;
const istDate = (ms: number) => new Date(ms + 19800000).toISOString().slice(0, 10);
export function splitTime(target: number, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((target - now) / 1000));
  return { days: Math.floor(seconds / 86400), hours: Math.floor(seconds % 86400 / 3600), minutes: Math.floor(seconds % 3600 / 60), seconds: seconds % 60 };
}
export function countdownState(target: number, now = Date.now()) {
  const remaining = splitTime(target, now);
  const today = istDate(now) === istDate(target);
  const ended = istDate(now) > istDate(target);
  const ticker = today ? 'Today' : ended ? 'Event ended' : `${remaining.days} ${remaining.days === 1 ? 'day' : 'days'} ${target - now <= 3 * DAY ? `${remaining.hours} hrs ` : ''}to go`;
  return { remaining, today, ended, ticker };
}

// Registration stays open throughout the configured closing day.
export function countdownDisplay(target: number, now: number, kind = 'event') {
  const state = countdownState(target, now);
  const status = kind === 'deadline' ? (now >= target ? 'Registration closed' : '') : state.today ? 'Today' : state.ended ? 'Event ended' : '';
  return { ...state, status };
}
