import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Maximize2, Minimize2, Settings2 } from "lucide-react";
import { V2 } from "@/content";
import type { VenueTheme } from "@/lib/fmt";
import { VenuePattern } from "@/components/venue-pattern";

/** Full-viewport frame. Handles screen mode (fullscreen) and hiding controls after 3 s of stillness. */
export function ScreenShell({ brandColor, theme, onGear, children }: {
  brandColor: string | null;
  theme?: VenueTheme | null;
  onGear?: () => void;
  children: (ctx: { screenMode: boolean; idle: boolean; enter: () => void }) => ReactNode;
}) {
  const [screenMode, setScreenMode] = useState(false);
  const [idle, setIdle] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const onFs = () => setScreenMode(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const wake = useCallback(() => {
    setIdle(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setIdle(true), 3000);
  }, []);

  useEffect(() => {
    wake();
    window.addEventListener("mousemove", wake);
    window.addEventListener("keydown", wake);
    window.addEventListener("touchstart", wake);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("mousemove", wake);
      window.removeEventListener("keydown", wake);
      window.removeEventListener("touchstart", wake);
    };
  }, [wake]);

  const enter = () => {
    document.documentElement.requestFullscreen?.().catch(() => setScreenMode(true));
    setScreenMode(true);
  };
  const exit = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    setScreenMode(false);
  };

  const hidden = screenMode && idle;
  return (
    <div
      data-testid="screen-root"
      className={`screen-root flex flex-col ${hidden ? "idle" : ""}`}
      style={{
        padding: "3vh 2.6vw 2.4vh",
        ...(brandColor ? { ["--brand" as string]: brandColor } : {}),
        ...(theme ? { ["--venue" as string]: theme.primary, ["--venue-accent" as string]: theme.accent ?? theme.primary, ["--venue-soft" as string]: theme.soft ?? "hsl(var(--secondary))" } : {}),
      }}
    >
      {theme && (
        <>
          <VenuePattern theme={theme} />
          <div aria-hidden data-testid="venue-strip" className="absolute top-0 inset-x-0 flex" style={{ height: "1.3vh" }}>
            <span className="flex-1" style={{ background: theme.primary }} />
            {theme.accent && <span style={{ width: "22%", background: theme.accent }} />}
          </div>
          <div aria-hidden data-testid="venue-strip-bottom" className="absolute bottom-0 inset-x-0 flex" style={{ height: "0.8vh" }}>
            {theme.accent && <span style={{ width: "22%", background: theme.accent }} />}
            <span className="flex-1" style={{ background: theme.primary }} />
          </div>
        </>
      )}
      {children({ screenMode, idle: hidden, enter })}
      {screenMode && (
        <>
          <button data-testid="button-exit-screen-mode" onClick={exit} className="chrome absolute top-[1.4vh] right-[1.4vw] z-40 inline-flex items-center gap-2 rounded-full bg-foreground/85 text-background font-sans text-sm font-medium px-4 py-2 shadow-lg hover:bg-foreground">
            <Minimize2 className="size-4" />{V2.exitScreenMode}
          </button>
          {onGear && (
            <button data-testid="button-gear" onClick={onGear} aria-label={V2.settings} className="chrome absolute bottom-[1.6vh] right-[1.4vw] z-40 size-11 rounded-full bg-card border border-card-border shadow-lg inline-flex items-center justify-center text-foreground hover:rotate-45 transition-transform">
              <Settings2 className="size-5" />
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function ScreenModeButton({ onClick }: { onClick: () => void }) {
  return (
    <button data-testid="button-screen-mode" onClick={onClick} className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-foreground bg-white text-foreground font-sans text-sm font-bold px-4 h-10 hover:bg-secondary transition-colors">
      <Maximize2 className="size-4" />{V2.screenMode}
    </button>
  );
}

export function GearButton({ onClick }: { onClick: () => void }) {
  return (
    <button data-testid="button-settings" onClick={onClick} aria-label={V2.settings} className="size-10 rounded-full bg-card border border-card-border inline-flex items-center justify-center text-foreground hover:bg-muted transition-colors">
      <Settings2 className="size-[18px]" />
    </button>
  );
}
