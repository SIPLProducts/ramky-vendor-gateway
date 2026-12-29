import { useState, type ComponentProps } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export function CompactActionButton({ label, className, variant = 'ghost', size: _size, asChild: _asChild, onMouseEnter, onMouseLeave, onFocus, onBlur, ...props }: ComponentProps<typeof Button> & { label: string }) {
  const action = label.toLowerCase().includes('compare') ? 'compare' : label.toLowerCase().includes('comment') ? 'comments' : label.toLowerCase().includes('download') ? 'download' : label.toLowerCase().includes('view') && !label.toLowerCase().includes('refresh') ? 'view' : 'neutral';
  const [open, setOpen] = useState(false);
  return <Tooltip open={open} onOpenChange={setOpen} delayDuration={0} disableHoverableContent><TooltipTrigger asChild><button {...props} data-existing-action={action} type={props.type || "button"} className={cn(buttonVariants({ size: "icon", variant }), "existing-vendor-icon", className)} aria-label={props['aria-label'] || label}
    onMouseEnter={event => { setOpen(true); onMouseEnter?.(event); }}
    onMouseLeave={event => { setOpen(false); onMouseLeave?.(event); }}
    onFocus={event => { setOpen(true); onFocus?.(event); }}
    onBlur={event => { setOpen(false); onBlur?.(event); }}
  /></TooltipTrigger><TooltipContent side="top" collisionPadding={8} className="existing-vendor-action-tooltip whitespace-nowrap text-xs">{label}</TooltipContent></Tooltip>;
}

export function CompactName({ value, className = '' }: { value: string; className?: string }) {
  return <Tooltip delayDuration={150}><TooltipTrigger asChild><span tabIndex={0} className={`existing-vendor-single-line ${className}`}>{value}</span></TooltipTrigger><TooltipContent side="top" collisionPadding={8} className="max-w-[min(32rem,calc(100vw-24px))] break-words text-xs">{value}</TooltipContent></Tooltip>;
}
