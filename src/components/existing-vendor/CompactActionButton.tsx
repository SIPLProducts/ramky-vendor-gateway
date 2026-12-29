import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export function CompactActionButton({ label, ...props }: ComponentProps<typeof Button> & { label: string }) {
  return <Tooltip delayDuration={150}><TooltipTrigger asChild><Button {...props} size="icon" variant={props.variant || 'ghost'} className="existing-vendor-icon" aria-label={props['aria-label'] || label} /></TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip>;
}