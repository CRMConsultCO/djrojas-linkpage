// Event times are written as Savannah wall-clock time, such as 2027-01-09T21:00.
// This turns one into a real moment, daylight saving included.
function eventMs(local) {
  const t = Date.parse(local + 'Z'), p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(t).map(x => [x.type, +x.value]));
  return t + (t - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute));
}

// The calendar file for one event. tools/make-ics.mjs uses this same function to write event.ics.
function makeIcs(ev) {
  const utc = d => new Date(eventMs(d)).toISOString().replace(/[-:]|\.\d+/g, '');
  const safe = s => String(s).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
  // Lines longer than 75 bytes continue on the next line after a space.
  const fold = line => { let out = '', n = 0; for (const c of line) { const b = new TextEncoder().encode(c).length; if (n + b > 74) { out += '\r\n '; n = 1; } out += c; n += b; } return out; };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//COCO Systems//DJ Rojas//EN', 'BEGIN:VEVENT',
    `UID:${utc(ev.starts)}@djrojas`, `DTSTAMP:${utc(ev.starts)}`, `DTSTART:${utc(ev.starts)}`, `DTEND:${utc(ev.ends)}`,
    `SUMMARY:${safe(ev.title + ' with DJ Rojas')}`, `LOCATION:${safe(ev.venue)}`, `DESCRIPTION:${safe(ev.line + ' ' + ev.door)}`,
    'END:VEVENT', 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
