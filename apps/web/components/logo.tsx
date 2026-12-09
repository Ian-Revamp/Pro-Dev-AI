export function Logo({
  size = 22,
  tone = "navy",
}: {
  size?: number;
  tone?: "navy" | "light";
}) {
  const outline = tone === "light" ? "border-white" : "border-navy";
  return (
    <span className="inline-flex items-center gap-[5px]" aria-hidden="true">
      <span
        className={`rounded-full border-2 ${outline}`}
        style={{ width: size, height: size }}
      />
      <span
        className={`rounded-full border-2 ${outline}`}
        style={{ width: size, height: size }}
      />
      <span
        className="rounded-full bg-amber"
        style={{ width: size, height: size }}
      />
    </span>
  );
}

export function BrandLockup({
  tone = "navy",
  size = 20,
}: {
  tone?: "navy" | "light";
  size?: number;
}) {
  return (
    <span className="inline-flex items-center gap-3">
      <Logo size={size} tone={tone} />
      <span
        className={`text-[15px] font-semibold tracking-tight ${
          tone === "light" ? "text-white" : "text-navy"
        }`}
      >
        Out of Office AI
      </span>
    </span>
  );
}
