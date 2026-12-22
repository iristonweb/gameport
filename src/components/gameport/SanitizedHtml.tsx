import { sanitizeBlogHtml } from '../../lib/security/sanitize';
type Props = {
  html: string | null | undefined;
  className?: string;
};
export function SanitizedHtml({ html, className }: Props) {
  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(html) }}
    />
  );
}