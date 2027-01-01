import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";

import { cn } from "@/lib/utils";

const Tabs = TabsPrimitive.Root;

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, children, ...props }, forwardedRef) => {
  const listRef = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(forwardedRef, () => listRef.current!);

  React.useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    let frame = 0;
    const measure = () => {
      const active = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"][data-state="active"]'))
        .find(tab => tab.closest('[role="tablist"]') === list);
      if (!active || !active.getClientRects().length) {
        list.removeAttribute('data-indicator-ready');
        return;
      }
      const box = list.getBoundingClientRect();
      const tabBox = active.getBoundingClientRect();
      list.style.setProperty('--tab-left', `${tabBox.left - box.left + list.scrollLeft - list.clientLeft}px`);
      list.style.setProperty('--tab-top', `${tabBox.top - box.top + list.scrollTop - list.clientTop}px`);
      list.style.setProperty('--tab-width', `${tabBox.width}px`);
      list.style.setProperty('--tab-height', `${tabBox.height}px`);
      list.setAttribute('data-indicator-ready', 'true');
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const resize = new ResizeObserver(schedule);
    const observeSizes = () => {
      resize.disconnect();
      resize.observe(list);
      list.querySelectorAll('[role="tab"]').forEach(tab => resize.observe(tab));
    };
    const mutation = new MutationObserver(() => { observeSizes(); schedule(); });
    mutation.observe(list, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-state', 'disabled'] });
    observeSizes();
    measure();
    list.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    document.fonts.ready.then(() => { if (list.isConnected) schedule(); });
    return () => {
      cancelAnimationFrame(frame);
      mutation.disconnect();
      resize.disconnect();
      list.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return (
    <TabsPrimitive.List
      ref={listRef}
      className={cn(
        "portal-tabs inline-flex h-10 items-center justify-start rounded-full p-1 max-w-full overflow-x-auto scrollbar-hide whitespace-nowrap",
        className,
      )}
      {...props}
    >
      <span aria-hidden="true" className="portal-tab-indicator" />
      {children}
    </TabsPrimitive.List>
  );
});
TabsList.displayName = TabsPrimitive.List.displayName;

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "portal-tab inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3 py-1.5 font-medium ring-offset-background focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      className,
    )}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

export { Tabs, TabsList, TabsTrigger, TabsContent };
