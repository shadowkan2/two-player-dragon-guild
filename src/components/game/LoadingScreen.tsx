import { WifiOff } from "lucide-react";

import { Button } from "@/components/ui/button";

export function LoadingScreen({ offline = false, onRetry }: { offline?: boolean; onRetry?: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 pt-[env(safe-area-inset-top)] text-center">
      <div className="relative h-1 w-56 overflow-hidden bar-track">
        <div className="absolute inset-y-0 left-0 w-1/3 bar-xp animate-pulse" />
      </div>
      <p className="font-display text-2xl font-bold uppercase tracking-[0.4em] text-primary text-glow">Link Start</p>
      {offline ? (
        <>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <WifiOff className="size-4 text-destructive" /> Sem conexão com a guilda. Tentando de novo…
          </p>
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              Tentar agora
            </Button>
          )}
        </>
      ) : (
        <p className="hud-label">Sincronizando a guilda…</p>
      )}
    </div>
  );
}
