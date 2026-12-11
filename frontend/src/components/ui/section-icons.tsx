import { cn } from "@/lib/format";

type IconProps = { className?: string };

/** Custom duotone sky-blue marks — crafted for Albo instead of generic stock outline icons. */

export function CadenceIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <rect x="3" y="13" width="4" height="8" rx="2" fill="#bae6fd" />
      <rect x="10" y="8" width="4" height="13" rx="2" fill="#38bdf8" />
      <rect x="17" y="4" width="4" height="17" rx="2" fill="#0284c7" />
    </svg>
  );
}

export function IndicatorIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <circle cx="12" cy="12" r="9" fill="#e0f2fe" />
      <path d="M12 3a9 9 0 0 1 9 9h-9V3Z" fill="#38bdf8" />
      <circle cx="12" cy="12" r="3.2" fill="#0284c7" />
    </svg>
  );
}

export function ReadinessIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <circle cx="12" cy="12" r="9" fill="#e0f2fe" />
      <path
        d="M8.5 12.2 10.9 14.6 15.8 9.4"
        stroke="#0284c7"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CareScheduleIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <rect x="3" y="5" width="18" height="16" rx="4" fill="#e0f2fe" />
      <path d="M3 9a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v1H3V9Z" fill="#0ea5e9" />
      <circle cx="9" cy="15" r="1.5" fill="#0284c7" />
      <circle cx="15" cy="15" r="1.5" fill="#38bdf8" />
    </svg>
  );
}

export function LedgerIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <rect x="3" y="5" width="18" height="3.5" rx="1.75" fill="#0284c7" />
      <rect x="3" y="10.5" width="13" height="3.5" rx="1.75" fill="#38bdf8" />
      <rect x="3" y="16" width="9" height="3.5" rx="1.75" fill="#bae6fd" />
    </svg>
  );
}

export function HorizonIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <circle cx="14.5" cy="9.5" r="4.5" fill="#38bdf8" />
      <path
        d="M6.5 18h10a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6-1.2A4 4 0 0 0 6.5 18Z"
        fill="#0284c7"
        fillOpacity="0.88"
      />
    </svg>
  );
}

export function AssistantIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <path d="M4 7a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-5.2L7 20.5V17H8a4 4 0 0 1-4-4V7Z" fill="#e0f2fe" />
      <circle cx="9.5" cy="10" r="1.4" fill="#0284c7" />
      <circle cx="14.5" cy="10" r="1.4" fill="#38bdf8" />
    </svg>
  );
}

export function CareMapIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <path d="M12 3a7 7 0 0 1 7 7c0 4.8-5.5 10.2-7 11-1.5-.8-7-6.2-7-11a7 7 0 0 1 7-7Z" fill="#bae6fd" />
      <circle cx="12" cy="10" r="2.8" fill="#0284c7" />
    </svg>
  );
}

export function ReportsIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <rect x="4" y="3" width="16" height="18" rx="3.5" fill="#e0f2fe" />
      <rect x="8" y="8" width="8" height="2.2" rx="1.1" fill="#0284c7" />
      <rect x="8" y="12.2" width="6" height="2.2" rx="1.1" fill="#38bdf8" />
      <rect x="8" y="16" width="4" height="2.2" rx="1.1" fill="#7dd3fc" />
    </svg>
  );
}

export function ShieldConsentIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <path d="M12 3 5 6v5.5c0 4.6 3 8.2 7 9.5 4-1.3 7-4.9 7-9.5V6l-7-3Z" fill="#e0f2fe" />
      <path d="M9.2 12.2 11.2 14.2 15.2 10" stroke="#0284c7" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ProviderIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <circle cx="9.5" cy="8.5" r="3.5" fill="#0284c7" />
      <path d="M3.5 19a6 6 0 0 1 12 0" fill="#bae6fd" />
      <circle cx="17" cy="10" r="2.5" fill="#38bdf8" />
      <path d="M15.5 19a4.5 4.5 0 0 1 5.5-4.3" stroke="#0ea5e9" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function CheckInIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <circle cx="12" cy="12" r="9" fill="#e0f2fe" />
      <circle cx="9.2" cy="10.2" r="1.3" fill="#0284c7" />
      <circle cx="14.8" cy="10.2" r="1.3" fill="#0284c7" />
      <path d="M8.8 14.2a4.2 4.2 0 0 0 6.4 0" stroke="#0ea5e9" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function AdminPulseIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <rect x="3" y="4" width="18" height="16" rx="4" fill="#e0f2fe" />
      <path d="M6.5 13.5h3l1.6-4 2.2 6.5 1.7-2.5h2.5" stroke="#0284c7" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BellPulseIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-5 shrink-0", className)}>
      <path d="M12 4a5.5 5.5 0 0 0-5.5 5.5v3.2L5 15.5h14l-1.5-2.8V9.5A5.5 5.5 0 0 0 12 4Z" fill="#bae6fd" />
      <path d="M10 17.5a2 2 0 0 0 4 0" stroke="#0284c7" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="17.5" cy="6.5" r="2.5" fill="#0ea5e9" />
    </svg>
  );
}
