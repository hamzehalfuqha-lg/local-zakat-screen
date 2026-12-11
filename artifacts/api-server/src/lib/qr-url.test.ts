import { describe, expect, it } from "vitest";
import { campaignQrUrl, setQueryParams } from "@workspace/content";

const UTM = "utm_source=masjid_screen&utm_medium=qr&utm_campaign=v2-local";

describe("screen QR destination URLs", () => {
  it("adds src with ? when the URL has no query", () => {
    expect(campaignQrUrl("https://www.launchgood.com/v4/campaign/expanding_our_communitys_future", "v2-local"))
      .toBe(`https://www.launchgood.com/v4/campaign/expanding_our_communitys_future?src=local_mosque_network&${UTM}`);
  });
  it("keeps existing parameters as written and appends with &", () => {
    expect(campaignQrUrl("https://www.launchgood.com/v4/campaign/abc?ref=home&q=a+b%20c", "v2-local"))
      .toBe(`https://www.launchgood.com/v4/campaign/abc?ref=home&q=a+b%20c&src=local_mosque_network&${UTM}`);
  });
  it("replaces an existing src in place instead of adding a second one", () => {
    const out = campaignQrUrl("https://www.launchgood.com/v4/campaign/abc?src=internal_search_discover_mcws&x=1", "v2-local");
    expect(out).toBe(`https://www.launchgood.com/v4/campaign/abc?src=local_mosque_network&x=1&${UTM}`);
    expect(out.match(/[?&]src=/g)).toHaveLength(1);
  });
  it("removes duplicate src parameters", () => {
    expect(setQueryParams("https://x.test/a?src=1&b=2&src=3", { src: "local_mosque_network" })).toBe("https://x.test/a?src=local_mosque_network&b=2");
  });
  it("keeps the #fragment at the end", () => {
    expect(campaignQrUrl("https://www.launchgood.com/v4/campaign/abc#updates", "v2-local"))
      .toBe(`https://www.launchgood.com/v4/campaign/abc?src=local_mosque_network&${UTM}#updates`);
    expect(campaignQrUrl("https://www.launchgood.com/v4/campaign/abc?src=old&y=2#donate", "v2-local"))
      .toBe(`https://www.launchgood.com/v4/campaign/abc?src=local_mosque_network&y=2&${UTM}#donate`);
  });
  it("replaces existing UTM tags instead of duplicating them", () => {
    expect(campaignQrUrl("https://www.launchgood.com/v4/campaign/abc?utm_source=old", "B1"))
      .toBe("https://www.launchgood.com/v4/campaign/abc?utm_source=masjid_screen&src=local_mosque_network&utm_medium=qr&utm_campaign=B1");
  });
  it("handles a trailing ? and encodes the board id", () => {
    expect(campaignQrUrl("https://www.launchgood.com/v4/campaign/abc?", "a b"))
      .toBe("https://www.launchgood.com/v4/campaign/abc?src=local_mosque_network&utm_source=masjid_screen&utm_medium=qr&utm_campaign=a%20b");
  });
});
