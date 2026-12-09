function escapeText(value: string) {
  return value.replaceAll("\\", "\\\\").replace(/\r\n|[\r\n]/g, "\\n").replace(/[;,]/g, "\\$&");
}

function foldLine(value: string) {
  const encoder = new TextEncoder();
  const lines: string[] = [];
  let line = "";
  let size = 0;
  for (const char of value) {
    const length = encoder.encode(char).byteLength;
    if (size + length > 75) {
      lines.push(line);
      line = " ";
      size = 1;
    }
    line += char;
    size += length;
  }
  return [...lines, line].join("\r\n");
}

function utc(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function calendarEvent(revealAt: string, personalUrl: string, now = new Date()) {
  const start = new Date(revealAt);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//The DEV Gift Exchange//Reveal Reminder//EN",
    "CALSCALE:GREGORIAN", "BEGIN:VEVENT", `UID:${encodeURIComponent(personalUrl)}`,
    `DTSTAMP:${utc(now)}`, `DTSTART:${utc(start)}`,
    `DTEND:${utc(new Date(start.getTime() + 15 * 60_000))}`, "SUMMARY:Unwrap your DEV gift",
    `URL:${personalUrl}`,
    `DESCRIPTION:${escapeText(`Discover the article another developer chose to share. Open your reveal page: ${personalUrl}`)}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT15M", "DESCRIPTION:Your DEV gift is almost ready",
    "END:VALARM", "END:VEVENT", "END:VCALENDAR",
  ].map(foldLine).join("\r\n") + "\r\n";
}
