import { Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/** Texto que vira campo de edição ao clicar. Enter salva, Esc cancela. */
export function EditableName({
  value,
  placeholder,
  onSave,
  className,
  inputClassName,
  label,
}: {
  value: string;
  placeholder?: string;
  onSave: (v: string) => boolean | void;
  className?: string;
  inputClassName?: string;
  label: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      setDraft(value);
      requestAnimationFrame(() => ref.current?.select());
    }
  }, [editing, value]);

  const save = () => {
    const ok = onSave(draft);
    if (ok !== false) setEditing(false);
  };

  if (editing) {
    return (
      <input
        ref={ref}
        aria-label={label}
        value={draft}
        maxLength={40}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          if (e.key === "Escape") setEditing(false);
        }}
        className={cn(
          "w-full min-w-0 rounded-sm border border-primary/60 bg-background/60 px-2 py-0.5 text-foreground outline-none shadow-glow",
          inputClassName,
        )}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      title={`Editar ${label.toLowerCase()}`}
      aria-label={`${label}: ${value || placeholder}. Clique para editar`}
      className={cn("group inline-flex max-w-full items-center gap-1.5 text-left transition-colors hover:text-primary", className)}
    >
      <span className={cn("truncate", !value && "italic text-muted-foreground")}>{value || placeholder}</span>
      <Pencil className="size-3.5 shrink-0 opacity-40 transition-opacity group-hover:opacity-100" aria-hidden />
    </button>
  );
}
