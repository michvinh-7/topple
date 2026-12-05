"use client";

import * as Menu from "@radix-ui/react-dropdown-menu";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../lib/utils";

/** A small menu on Radix Dropdown Menu, with the Topple tokens. Not modal, so the panel behind it stays usable. */
export function Dropdown({ trigger, children }: { trigger: ReactNode; children: ReactNode }) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>{trigger}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="start"
          sideOffset={6}
          className="z-[60] min-w-[200px] rounded-lg border border-solid border-line bg-panel p-1 text-sm text-ink shadow-lg"
        >
          {children}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

export function DropdownItem({ className, ...props }: ComponentProps<typeof Menu.Item>) {
  return (
    <Menu.Item
      {...props}
      className={cn("flex min-h-11 cursor-pointer select-none items-center rounded-md px-3 outline-none data-[highlighted]:bg-stage sm:min-h-9", className)}
    />
  );
}

export function DropdownLabel(props: ComponentProps<typeof Menu.Label>) {
  return <Menu.Label {...props} className="px-3 py-1.5 text-xs text-muted" />;
}

export function DropdownSeparator() {
  return <Menu.Separator className="my-1 h-px bg-line" />;
}
