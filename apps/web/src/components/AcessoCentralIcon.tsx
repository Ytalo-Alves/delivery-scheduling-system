import type { ImgHTMLAttributes } from 'react';

type AcessoCentralIconProps = ImgHTMLAttributes<HTMLImageElement> & {
  tone?: 'primary' | 'mono' | 'mark';
};

export function AcessoCentralIcon({ tone: _tone = 'primary', alt = '', ...props }: AcessoCentralIconProps) {
  return (
    <img src="/app-icon.png" alt={alt} draggable={false} {...props} />
  );
}
