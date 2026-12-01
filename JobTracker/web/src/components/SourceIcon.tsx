import { sourceIcon } from "@/lib/sources";

export function SourceIcon({ source }: { source: string }) {
  const { icon, color } = sourceIcon(source);
  return (
    <span className="si" style={{ background: color }} title={source} aria-label={source} data-source={source}>
      {icon}
    </span>
  );
}
