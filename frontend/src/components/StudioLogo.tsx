interface StudioLogoProps {
  size?: "sm" | "md" | "lg";
}

export function StudioLogo({ size = "md" }: StudioLogoProps) {
  const iconSize =
    size === "lg" ? "h-8 w-8" : size === "sm" ? "h-6 w-6" : "h-7 w-7";
  const textSize =
    size === "lg" ? "text-xl" : size === "sm" ? "text-base" : "text-lg";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className={iconSize}
        aria-hidden="true"
      >
        <path
          d="M16 3L27.5 9.5V22.5L16 29L4.5 22.5V9.5L16 3Z"
          stroke="#D9B68C"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path
          d="M16 3V16M16 16L27.5 9.5M16 16L4.5 9.5M16 16V29"
          stroke="#A8A298"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="16" r="2.2" fill="#E2C29B" />
      </svg>
      <span className={`font-semibold tracking-tight text-[#F4F0EA] ${textSize}`}>
        Ditto3D
      </span>
    </span>
  );
}
