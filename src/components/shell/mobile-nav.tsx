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
        className="-ml-2.5 grid size-11 place-items-center rounded-full text-(--soft) hover:bg-(--raise) lg:hidden"
      >
        <Menu aria-hidden className="size-5.5" strokeWidth={1.75} />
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
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-0 bg-canvas p-0 text-ink backdrop:bg-black/60"
      >
        <div className="relative flex h-full flex-col overflow-y-auto px-4 pt-7 pb-6">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => dialog.current?.close()}
            className="absolute top-5 right-3 grid size-11 place-items-center rounded-full text-(--soft) hover:bg-(--raise)"
          >
            <X aria-hidden className="size-5" strokeWidth={1.75} />
          </button>
          {children}
        </div>
      </dialog>
    </>
  );
}
