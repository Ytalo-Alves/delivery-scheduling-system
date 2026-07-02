import type { ImgHTMLAttributes } from 'react';

type PortalAgendaIconProps = ImgHTMLAttributes<HTMLImageElement> & {
  tone?: 'primary' | 'mono' | 'mark';
};

export function PortalAgendaIcon({ tone: _tone = 'primary', alt = '', ...props }: PortalAgendaIconProps) {
  return (
    <img src="/app-icon.png" alt={alt} draggable={false} {...props} />
  );
}
