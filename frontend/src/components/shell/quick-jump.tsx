"use client";

import { ArrowUpRight, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export interface QuickJumpItem {
  href: string;
  label: string;
  keywords: string;
}

export function QuickJumpSearch({
  items,
  placeholder,
  id = "global-search",
}: {
  items: QuickJumpItem[];
  placeholder: string;
  id?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLFormElement>(null);

  const trimmed = query.trim().toLowerCase();
  const matches = items
    .filter(
      (item) =>
        !trimmed ||
        item.label.toLowerCase().includes(trimmed) ||
        item.keywords.toLowerCase().includes(trimmed),
    )
    .slice(0, 6);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (e.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, []);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (matches[0]) {
      router.push(matches[0].href);
      setQuery("");
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  return (
    <form ref={wrapRef} role="search" className="relative w-full max-w-md" onSubmit={onSubmit}>
      <label htmlFor={id} className="sr-only">
        Search Albo
      </label>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        id={id}
        ref={inputRef}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        placeholder={placeholder}
        className="h-10 w-full rounded-full border border-line bg-[#f4f8ff] pl-10 pr-14 text-sm text-ink transition-colors placeholder:text-muted focus:border-sky-400 focus:bg-white focus:outline-none"
      />
      <kbd className="pointer-events-none absolute right-3.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-line bg-white px-1.5 py-0.5 font-mono text-[10px] text-muted sm:block">
        ⌘K
      </kbd>

      {open && (
        <div className="animate-menu-pop absolute left-0 z-40 mt-2 w-full rounded-2xl border border-line bg-white p-1.5 shadow-[var(--shadow-pop)]">
          {matches.length === 0 ? (
            <p className="px-3 py-3 text-xs text-muted">No matching pages.</p>
          ) : (
            <ul>
              {matches.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => {
                      setQuery("");
                      setOpen(false);
                    }}
                    className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-sky-50 hover:text-ink"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="size-3.5 text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}
