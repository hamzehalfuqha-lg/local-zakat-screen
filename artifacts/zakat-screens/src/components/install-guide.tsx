import { Link } from "wouter";
import { INSTALL } from "@workspace/content";
import { Cast, Laptop, MonitorPlay, Printer, Tv, Wifi } from "lucide-react";

/** Plain-language "how to put this on your TV" guide (setup result page and dashboard). */
export function InstallGuide({ shortLink, code }: { shortLink: string; code: string }) {
  const steps = [
    { icon: Tv, title: INSTALL.options.smartTv, body: <>Open the TV's web browser, type <strong className="font-mono">{shortLink}</strong> and switch to full screen.</> },
    { icon: Cast, title: INSTALL.options.noBrowser, body: <>Plug in a low-cost streaming stick or Android TV box that has a browser, then open the short link on it.</> },
    { icon: MonitorPlay, title: INSTALL.options.signage, body: <>Add the short link as a <strong>"web page"</strong> or <strong>"URL"</strong> slide.</> },
    { icon: Laptop, title: INSTALL.options.laptop, body: <>Connect it to the TV with an HDMI cable, open the short link in the browser and go full screen (F11).</> },
  ];
  return (
    <section id="install" data-testid="section-install-guide" className="rounded-xl border border-card-border bg-card p-6 md:p-7">
      <h3 className="font-serif text-2xl md:text-3xl font-semibold">{INSTALL.heading}</h3>
      <p className="text-muted-foreground mt-1">{INSTALL.intro}</p>
      <div className="arch-rule mt-4 max-w-[10rem]" />
      <ul className="mt-5 grid sm:grid-cols-2 gap-x-6 gap-y-5">
        {steps.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/8 text-primary"><Icon className="h-[18px] w-[18px]" /></span>
            <div>
              <p className="font-semibold text-foreground">{title}</p>
              <p className="text-sm text-muted-foreground leading-relaxed mt-0.5">{body}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex gap-3 rounded-lg bg-secondary/70 px-4 py-3">
        <Wifi className="h-4 w-4 text-accent mt-1 shrink-0" />
        <p className="text-sm text-muted-foreground leading-relaxed">
          <strong className="text-foreground">Tip:</strong> the TV needs internet. After a power cut, someone must reopen the link, unless the device has a kiosk app that opens it on start-up.
        </p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-accent/50 px-4 py-3">
        <Printer className="h-4 w-4 text-accent shrink-0" />
        <p className="text-sm text-muted-foreground flex-1 min-w-[14rem]">
          <strong className="text-foreground">{INSTALL.options.usb}</strong> {INSTALL.usbText}
        </p>
        <Link href={`/poster/${code}`} data-testid="link-poster" className="rounded-md bg-accent text-accent-foreground px-4 py-2 text-sm font-semibold hover:bg-accent/90">
          {INSTALL.posterButton}
        </Link>
      </div>
    </section>
  );
}
