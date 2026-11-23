"use client";

import { useRef } from "react";
import { Menu, X } from "lucide-react";

// Below lg the sidebar is hidden; this menu button opens it as a modal drawer.
export function MobileNav({ children }: { children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        aria-label="Open menu"
        onClick={() => dialog.current?.showModal()}
        className="-ml-1.5 rounded-md p-1.5 text-muted hover:bg-subtle lg:hidden"
      >
        <Menu className="size-5.5" strokeWidth={1.5} />
      </button>

      <dialog
        ref={dialog}
        aria-label="Menu"
        // Close on backdrop clicks and on nav link clicks.
        onClick={(e) => {
          if (e.target === e.currentTarget || (e.target as HTMLElement).closest("a")) {
            e.currentTarget.close();
          }
        }}
        className="m-0 h-dvh max-h-none w-64 max-w-[85vw] border-0 bg-white p-0 text-ink backdrop:bg-ink/40"
      >
        <div className="relative flex h-full flex-col px-5 pt-8 pb-6">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => dialog.current?.close()}
            className="absolute top-6 right-4 rounded-md p-1.5 text-muted hover:bg-subtle"
          >
            <X className="size-5" strokeWidth={1.5} />
          </button>
          {children}
        </div>
      </dialog>
    </>
  );
}
