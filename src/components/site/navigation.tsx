"use client";

import { ChevronDown, Menu, Moon, Search, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { MenuLink } from "@/lib/site";

type Suggestion = { title: string; href: string; kind: string; description?: string };

export function LiveSearch({ autoFocus = false, initialValue = "" }: { autoFocus?: boolean; initialValue?: string }) {
  const id = useId();
  const [query, setQuery] = useState(initialValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [focused, setFocused] = useState(false);
  const [selected, setSelected] = useState(-1);
  const [loading, setLoading] = useState(false);
  const listVisible = focused && query.trim().length >= 2 && (loading || items.length > 0);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: controller.signal })
        .then(async (response) => response.ok ? response.json() as Promise<{ results: Suggestion[] }> : { results: [] })
        .then((result) => {
          if (!controller.signal.aborted) setItems(result.results.slice(0, 7));
        })
        .catch(() => {
          if (!controller.signal.aborted) setItems([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 180);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setFocused(false);
      return;
    }
    if (event.key === "ArrowDown" && items.length) {
      event.preventDefault();
      setSelected((value) => (value + 1) % items.length);
      setFocused(true);
    }
    if (event.key === "ArrowUp" && items.length) {
      event.preventDefault();
      setSelected((value) => value <= 0 ? items.length - 1 : value - 1);
      setFocused(true);
    }
    if (event.key === "Enter" && listVisible && items[selected]) {
      event.preventDefault();
      window.location.assign(items[selected].href);
    }
  }

  return (
    <form className="nav-search" action="/search" role="search" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
    }}>
      <label className="visually-hidden" htmlFor={id}>Search Droidfield</label>
      <button type="submit" aria-label="Search"><Search size={17} /></button>
      <input
        autoFocus={autoFocus}
        autoComplete="off"
        aria-autocomplete="list"
        aria-controls={listVisible ? `${id}-suggestions` : undefined}
        aria-expanded={listVisible}
        aria-activedescendant={listVisible && selected >= 0 ? `${id}-result-${selected}` : undefined}
        id={id}
        role="combobox"
        name="q"
        placeholder="Search apps and games"
        value={query}
        onChange={(event) => {
          setItems([]);
          setLoading(false);
          setSelected(-1);
          setFocused(true);
          setQuery(event.target.value);
        }}
        onFocus={() => setFocused(true)}
        onKeyDown={handleKey}
        maxLength={100}
      />
      {listVisible && <div className="suggestion-popover">
        {loading && <p role="status">Searching…</p>}
        <ul id={`${id}-suggestions`} className="suggestion-list" role="listbox" aria-label="Search suggestions">
          {items.map((item, index) => <li id={`${id}-result-${index}`} role="option" key={item.href}
            aria-selected={selected === index}>
            <Link href={item.href} onClick={() => setFocused(false)} tabIndex={-1}>
              <span>{item.title}</span><small>{item.kind}</small>
            </Link>
          </li>)}
        </ul>
      </div>}
    </form>
  );
}

export function ThemeToggle() {
  const [light, setLight] = useState(false);
  useEffect(() => {
    const saved = localStorage.getItem("droidfield-theme");
    document.documentElement.dataset.theme = saved === "light" ? "light" : "dark";
    setLight(saved === "light");
  }, []);
  return (
    <button
      type="button"
      className="icon-button"
      onClick={() => {
        const next = !light;
        setLight(next);
        const theme = next ? "light" : "dark";
        document.documentElement.dataset.theme = theme;
        localStorage.setItem("droidfield-theme", theme);
      }}
      aria-pressed={light}
      aria-label="Light mode"
      title={light ? "Use dark mode" : "Use light mode"}
    >
      {light ? <Moon size={18} /> : <Sun size={18} />}
    </button>
  );
}

function NavItems({ items, mobile, onVisit }: { items: MenuLink[]; mobile?: boolean; onVisit?: () => void }) {
  const location = usePathname();
  const previous = useRef<HTMLDetailsElement | null>(null);
  return (
    <ul className={mobile ? "mobile-links" : "main-links"}>
      {items.map((item) =>
        item.children.length ? (
          <li className="nav-with-children" key={item.id}>
            <details onToggle={(event) => {
              if (mobile || !event.currentTarget.open) return;
              if (previous.current && previous.current !== event.currentTarget) previous.current.open = false;
              previous.current = event.currentTarget;
            }} onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary")?.focus();
              }
            }}>
              <summary className={location.startsWith(item.url) && item.url !== "/" ? "active" : undefined}>
                {item.title} <ChevronDown size={13} />
              </summary>
              <ul className="nav-mega">
                <li><Link href={item.url} onClick={(event) => {
                  const menu = event.currentTarget.closest("details");
                  if (menu) menu.open = false;
                  onVisit?.();
                }}>All {item.title.toLowerCase()}</Link></li>
                {item.children.map((child) => <li key={child.id}>
                  <Link href={child.url} aria-current={location === child.url ? "page" : undefined} onClick={(event) => {
                    const menu = event.currentTarget.closest("details");
                    if (menu) menu.open = false;
                    onVisit?.();
                  }}>{child.title}</Link>
                </li>)}
              </ul>
            </details>
          </li>
        ) : (
          <li key={item.id}><Link href={item.url} onClick={onVisit} aria-current={location === item.url ? "page" : undefined}>{item.title}</Link></li>
        ),
      )}
    </ul>
  );
}

export function HeaderControls({ navigation }: { navigation: MenuLink[] }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const id = useId();
  const searchId = useId();
  const [searchOpen, setSearchOpen] = useState(false);
  const searchButton = useRef<HTMLButtonElement>(null);
  return (
    <>
      <nav className="desktop-nav" aria-label="Main navigation"><NavItems items={navigation} /></nav>
      <div className="header-controls">
        <div className="desktop-search"><LiveSearch /></div>
        <button ref={searchButton} className="icon-button mobile-search-toggle" type="button" aria-label={searchOpen ? "Close search" : "Open search"}
          aria-expanded={searchOpen} aria-controls={searchOpen ? searchId : undefined} onClick={() => {
            setMenuOpen(false);
            setSearchOpen(!searchOpen);
          }}>{searchOpen ? <X size={19} /> : <Search size={19} />}</button>
        <ThemeToggle />
        <button ref={menuButton} type="button" className="icon-button mobile-menu-toggle" aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen} aria-controls={menuOpen ? id : undefined} onClick={() => {
            setSearchOpen(false);
            setMenuOpen(!menuOpen);
          }}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
      {searchOpen && <div className="mobile-search-panel" id={searchId} onKeyDown={(event) => {
        if (event.key === "Escape") {
          setSearchOpen(false);
          searchButton.current?.focus();
        }
      }}><LiveSearch autoFocus /></div>}
      {menuOpen && <nav className="mobile-nav" id={id} aria-label="Mobile navigation" onKeyDown={(event) => {
        if (event.key === "Escape") {
          setMenuOpen(false);
          menuButton.current?.focus();
        }
      }}>
        <NavItems items={navigation} mobile onVisit={() => setMenuOpen(false)} />
      </nav>}
    </>
  );
}
