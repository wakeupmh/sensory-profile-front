/** Nome do documento para a frase pronta: tira a extensão ("laudo.pdf" → "laudo"). */
export function documentDisplayName(title: string): string {
  const trimmed = title.trim();
  const dot = trimmed.lastIndexOf('.');
  if (dot > 0 && trimmed.length - dot <= 5) return trimmed.slice(0, dot);
  return trimmed;
}

/** Primeiro nome, para a frase ("de Ana"). */
export function childFirstName(fullName: string | null | undefined): string {
  return (fullName ?? '').trim().split(/\s+/)[0] ?? '';
}

const EXTENSION_BY_MIME: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/heic': 'heic',
  'image/webp': 'webp',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};

/**
 * Nome do arquivo enviado: o título, com a extensão do tipo quando o título não tem.
 * Sem extensão, quem recebe ("Laudo neuropediatra") não consegue abrir o arquivo.
 */
export function shareFileName(title: string, mimeType: string): string {
  const name = title.trim() || 'documento';
  const ext = EXTENSION_BY_MIME[mimeType.toLowerCase()];
  if (!ext || name.toLowerCase().endsWith(`.${ext}`) || (ext === 'jpg' && /\.jpe?g$/i.test(name))) return name;
  return `${name}.${ext}`;
}

/** Compartilha o arquivo pela folha de compartilhar do aparelho, quando ele suporta arquivos. */
export function canShareFiles(file: File): boolean {
  const nav = globalThis.navigator as Navigator | undefined;
  return Boolean(nav && typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] }));
}

/** Baixa o arquivo quando o aparelho não consegue compartilhá-lo. */
export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
