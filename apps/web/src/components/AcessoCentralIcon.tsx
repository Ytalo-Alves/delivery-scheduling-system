import type { ImgHTMLAttributes } from 'react';
import appIconUrl from '../assets/app-icon.png';

type AcessoCentralIconProps = ImgHTMLAttributes<HTMLImageElement> & {
  tone?: 'primary' | 'mono' | 'mark';
};

export function AcessoCentralIcon({ tone: _tone = 'primary', alt = '', ...props }: AcessoCentralIconProps) {
  return (
    <img src={appIconUrl} alt={alt} draggable={false} {...props} />
  );
}
