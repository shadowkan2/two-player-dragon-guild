export function LoadingScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
      <div className="relative h-1 w-56 overflow-hidden bar-track">
        <div className="absolute inset-y-0 left-0 w-1/3 bar-xp animate-pulse" />
      </div>
      <p className="font-display text-2xl font-bold uppercase tracking-[0.4em] text-primary text-glow">Link Start</p>
      <p className="hud-label">Sincronizando a guilda…</p>
    </div>
  );
}
