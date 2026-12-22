/** Text input with a live dropdown of suggestions (places, teams…). */
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import "./suggestInput.css";

type Option = { value: string; detail?: string };

export function SuggestInput({
  value,
  onChange,
  suggest,
  placeholder,
  ariaLabel,
  className,
  style,
  autoFocus,
  onEnter,
}: {
  value: string;
  onChange: (v: string) => void;
  suggest?: (q: string) => Promise<Option[]>;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
  autoFocus?: boolean;
  onEnter?: () => void;
}) {
  const [options, setOptions] = useState<Option[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typed = useRef(false);
  const listId = useId();

  useEffect(() => {
    const q = value.trim();
    if (!suggest || !typed.current || q.length < 2 || /^near\s*me$/i.test(q)) {
      setOptions([]);
      return;
    }
    let live = true;
    const t = setTimeout(() => {
      suggest(q)
        .then((o) => live && (setOptions(o), setActive(-1)))
        .catch(() => live && setOptions([]));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [value, suggest]);

  function pick(o: Option) {
    typed.current = false;
    onChange(o.value);
    setOpen(false);
    setOptions([]);
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    const show = open && options.length > 0;
    if (e.key === "ArrowDown" && show) {
      e.preventDefault();
      setActive((a) => (a + 1) % options.length);
    } else if (e.key === "ArrowUp" && show) {
      e.preventDefault();
      setActive((a) => (a <= 0 ? options.length - 1 : a - 1));
    } else if (e.key === "Enter") {
      if (show && active >= 0) {
        e.preventDefault();
        pick(options[active]);
      } else if (onEnter) onEnter();
    } else if (e.key === "Escape") setOpen(false);
  }

  const show = open && options.length > 0;
  return (
    <div className="suggest">
      <input
        type="text"
        className={className}
        style={style}
        value={value}
        placeholder={placeholder}
        aria-label={ariaLabel}
        autoFocus={autoFocus}
        autoComplete="off"
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        onChange={(e) => {
          typed.current = true;
          setOpen(true);
          onChange(e.target.value);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKey}
      />
      {show && (
        <ul className="suggest__list" id={listId} role="listbox">
          {options.map((o, i) => (
            <li
              key={o.value + (o.detail ?? "") + i}
              role="option"
              aria-selected={i === active}
              className={i === active ? "is-active" : undefined}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(o);
              }}
            >
              <strong>{o.value}</strong>
              {o.detail && <small>{o.detail}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
