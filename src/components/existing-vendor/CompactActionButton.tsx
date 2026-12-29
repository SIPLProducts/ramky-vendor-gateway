import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export function CompactActionButton({ label, ...props }: ComponentProps<typeof Button> & { label: string }) {
  return <Tooltip delayDuration={150}><TooltipTrigger asChild><Button {...props} size="icon" variant={props.variant || 'ghost'} className="existing-vendor-icon" aria-label={props['aria-label'] || label} /></TooltipTrigger><TooltipContent side="top" collisionPadding={8} className="whitespace-nowrap text-xs">{label}</TooltipContent></Tooltip>;
}

export function CompactName({ value, className = '' }: { value: string; className?: string }) {
  return <Tooltip delayDuration={150}><TooltipTrigger asChild><span tabIndex={0} className={`existing-vendor-single-line ${className}`}>{value}</span></TooltipTrigger><TooltipContent side="top" collisionPadding={8} className="max-w-[min(32rem,calc(100vw-24px))] break-words text-xs">{value}</TooltipContent></Tooltip>;
}
