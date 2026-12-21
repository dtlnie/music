import type { LyricLine } from '../types/studio';

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTimePrecise(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.0';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds - Math.floor(seconds)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function parseLrcOrText(raw: string, totalDuration = 28): LyricLine[] {
  const rows = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (rows.length === 0) return [];

  const lrcPattern = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;
  const hasTimestamps = rows.some((row) => lrcPattern.test(row));

  if (hasTimestamps) {
    const parsed: LyricLine[] = [];
    rows.forEach((row, idx) => {
      const m = row.match(lrcPattern);
      if (!m) return;
      const mins = Number(m[1]);
      const secs = Number(m[2]);
      const fracRaw = m[3] ?? '0';
      const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
      const text = m[4].trim();
      if (!text) return;
      parsed.push({
        id: `l-${Date.now()}-${idx}`,
        time: Number((mins * 60 + secs + frac).toFixed(2)),
        text,
      });
    });
    return parsed.sort((a, b) => a.time - b.time);
  }

  const step = Math.max(2.2, (totalDuration - 2.5) / Math.max(1, rows.length));
  return rows.map((text, idx) => ({
    id: `l-${Date.now()}-${idx}`,
    time: Number((1.0 + idx * step).toFixed(1)),
    text,
  }));
}

export function exportToLrc(lines: LyricLine[]): string {
  return [...lines]
    .sort((a, b) => a.time - b.time)
    .map((line) => {
      const mins = Math.floor(line.time / 60);
      const secs = Math.floor(line.time % 60);
      const cs = Math.floor((line.time - Math.floor(line.time)) * 100);
      return `[${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}] ${line.text}`;
    })
    .join('\n');
}
