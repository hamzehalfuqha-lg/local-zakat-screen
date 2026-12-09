import { BRAND } from "@workspace/content";
/** Phone-style preview of an outgoing message (demo only; nothing is sent yet). */
export function PhonePreview({ sender, body, time }: { sender: string; body: string; time: string }) {
  // Turn the remove link into a tappable-looking link.
  const parts = body.split(/(https?:\/\/\S+)/g);
  return (
    <div className="mx-auto w-[300px] rounded-[2.6rem] border-[10px] border-[#1b1f1f] bg-[#1b1f1f] shadow-2xl">
      <div className="overflow-hidden rounded-[2rem] bg-[#e9e4da]">
        <div className="flex items-center gap-2.5 bg-[#1f4e4f] px-4 pt-7 pb-3 text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-sm font-semibold">{sender.charAt(0)}</span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight">{sender}</p>
            <p className="text-[11px] text-white/70">{BRAND.name}</p>
          </div>
        </div>
        <div className="min-h-[360px] px-3 py-4">
          <p className="mx-auto mb-3 w-fit rounded-md bg-white/70 px-2 py-0.5 text-[10px] text-[#5b6563]">Today</p>
          <div className="max-w-[92%] rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-[13.5px] leading-snug text-[#1b2a2a] shadow-sm whitespace-pre-wrap break-words">
            {parts.map((p, i) => (/^https?:\/\//.test(p) ? <span key={i} className="text-[#1d6fb8] underline break-all">{p}</span> : <span key={i}>{p}</span>))}
            <span className="mt-1 block text-right text-[10px] text-[#8a9391]">{time}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
