import type { StudioProject } from '../types/studio';

const STORAGE_KEY = 'ascii-lyric-studio-project-v9';

export function saveProjectLocal(project: StudioProject): void {
  try {
    // Avoid exceeding localStorage quota with giant base64 images
    const sanitized: StudioProject = {
      ...project,
      customImageUrl:
        project.customImageUrl && project.customImageUrl.length > 400_000
          ? null
          : project.customImageUrl,
      sourceMode:
        project.customImageUrl && project.customImageUrl.length > 400_000
          ? 'preset'
          : project.sourceMode,
      lines: project.lines.map((l) =>
        l.imageUrl && l.imageUrl.length > 250_000 ? { ...l, imageUrl: undefined } : l
      ),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore quota errors
  }
}

export function loadProjectLocal(): StudioProject | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudioProject;
    if (!parsed || !parsed.image || !parsed.ascii || !parsed.lyrics || !parsed.motion) {
      return null;
    }
    return {
      ...parsed,
      lyrics: {
        ...parsed.lyrics,
        textStyle: parsed.lyrics.textStyle ?? 'pixel',
        strokeWidth: parsed.lyrics.strokeWidth ?? 4.5,
        strokeColor: parsed.lyrics.strokeColor ?? '#000000',
      },
    };
  } catch {
    return null;
  }
}

export function clearProjectLocal(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('ascii-lyric-studio-project-v8');
    localStorage.removeItem('ascii-lyric-studio-project-v7');
    localStorage.removeItem('ascii-lyric-studio-project-v6');
    localStorage.removeItem('ascii-lyric-studio-project-v5');
    localStorage.removeItem('ascii-lyric-studio-project-v4');
    localStorage.removeItem('ascii-lyric-studio-project-v3');
    localStorage.removeItem('ascii-lyric-studio-project-v2');
    localStorage.removeItem('ascii-lyric-studio-project-v1');
  } catch {
    // Ignore storage errors
  }
}

export function downloadProjectJson(project: StudioProject): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.name.toLowerCase().replace(/\s+/g, '-') || 'ascii-project'}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
