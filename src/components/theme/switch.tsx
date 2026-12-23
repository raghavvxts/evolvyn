"use client";
import { useId, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Sun, Moon, Monitor } from "lucide-react";
import { useAppearance } from "./provider";
const options = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
] as const;
export function AppearanceSwitch({ expanded = false }: { expanded?: boolean }) {
  const { appearance, choose } = useAppearance();
  const id = useId();
  const reduce = useReducedMotion();
  const [pointer, setPointer] = useState(false);
  return (
    <div
      className={`appearance-switch ${expanded ? "expanded" : ""}`}
      role="group"
      aria-label={expanded ? "Appearance settings" : "Appearance"}
    >
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-label={`Use ${value} appearance`}
          aria-pressed={appearance === value}
          title={`${label} appearance`}
          onPointerDown={() => setPointer(true)}
          onKeyDown={() => setPointer(false)}
          onClick={() => choose(value)}
        >
          {appearance === value && (
            <motion.span
              className="appearance-thumb"
              layoutId={`appearance-${id}`}
              initial={false}
              transition={
                reduce || !pointer
                  ? { duration: 0 }
                  : { type: "spring", bounce: 0, duration: 0.24 }
              }
            />
          )}
          <Icon size={16} aria-hidden="true" />
          {expanded ? (
            <span>{label}</span>
          ) : (
            <span className="sr-only">{label}</span>
          )}
        </button>
      ))}
    </div>
  );
}
