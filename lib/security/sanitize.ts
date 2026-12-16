import sanitizeHtml from 'sanitize-html';
const allowedTags = Array.from(
  new Set([
    ...(sanitizeHtml.defaults?.allowedTags || []),
    'img',
    'video',
    'source',
    'span',
    'div',
    'section',
    'article',
    'figure',
    'figcaption',
    'details',
    'summary',
    'mark',
    'abbr',
  ])
);
const options: any = {
  allowedTags,
  allowedAttributes: {
    '*': ['class', 'id', 'dir', 'lang'],
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'srcset', 'alt', 'loading', 'width', 'height'],
    video: ['controls', 'poster', 'src', 'preload', 'autoplay', 'muted', 'loop'],
    source: ['src', 'type', 'media'],
  },
  allowedSchemes: ['https', 'http', 'mailto', 'tel'],
  allowProtocolRelative: false,
  transformTags: {
    img: function (_tagname: string, attribs: Record<string, string>) {
      return {
        tagname: 'img',
        attribs: {
          ...attribs,
          loading: attribs.loading || 'lazy',
        },
      };
    },
  },
};
export function sanitizeBlogHtml(html: string | null | undefined): string {
  return sanitizeHtml(html || '', options);
}
export function sanitizeSingleLine(value: string | null | undefined, maxLength = 280): string {
  return String(value || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}