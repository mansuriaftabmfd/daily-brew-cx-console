import type { ReactNode } from "react";

export type BadgeTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "espresso";

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "border-[#E7DDD2] bg-[#F0E8DF] text-[#302722]",
  accent: "border-[#B77945]/30 bg-[#B77945]/12 text-[#8E5629]",
  success: "border-[#26845B]/30 bg-[#26845B]/10 text-[#1F6E4C]",
  warning: "border-[#D99A32]/35 bg-[#D99A32]/12 text-[#946414]",
  danger: "border-[#D9534F]/35 bg-[#D9534F]/10 text-[#B43734]",
  espresso: "border-[#3B2923]/30 bg-[#3B2923] text-[#FAF7F2]",
};

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
