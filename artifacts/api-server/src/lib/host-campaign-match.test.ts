import { describe, expect, it } from "vitest";
import type { LgCampaign } from "./campaigns/launchgood";
import { checkHostChoice, parseCampaignRef, pickHostCampaign, type Venue } from "./host-campaign-match";

/** Fixtures copied from the real LaunchGood data (Dec 2026). */
function campaign(p: Partial<LgCampaign> & Pick<LgCampaign, "id" | "name">): LgCampaign {
  return {
    slug: p.id, url: `https://www.launchgood.com/v4/campaign/${p.slug ?? p.id}`, status: "active", categories: ["mosque-community"],
    goal: { amountMinor: 100_000_00, currency: "USD" }, raised: { amountMinor: 50_000_00, currency: "USD" }, donationCount: 10,
    fundedPercentage: 50, daysLeft: null, zakatVerified: false, location: null, latitude: null, longitude: null,
    creatorName: null, organization: null, endDate: null, createdAt: "2025-01-01T00:00:00.000Z", ...p,
  };
}

// MCWS (Canton, MI) runs two campaigns. The older one has LaunchGood's state-wide point for Michigan (~280 km away).
const building = campaign({
  id: "397929", slug: "mcws__building_a_beautiful_community", name: "MCWS - Building a Beautiful Community", creatorName: "MCWS",
  location: "MI, United States", latitude: 42.2952766, longitude: -83.4383724, fundedPercentage: 106, createdAt: "2026-02-17T04:16:12.000Z",
});
const expanding = campaign({
  id: "154981", slug: "expanding_our_communitys_future", name: "Expanding Our Community’s Future", creatorName: "MCWS",
  location: "Canton, MI, United States", latitude: 44.3148443, longitude: -85.6023643, fundedPercentage: 46, createdAt: "2023-03-26T20:02:32.000Z",
});
const family = campaign({
  id: "500001", slug: "help_a_family_in_canton", name: "Help a family in Canton", creatorName: "Sarah S", categories: ["emergency"],
  location: "Canton, MI, United States", latitude: 42.30, longitude: -83.48, zakatVerified: true,
});
const otherMasjid = campaign({
  id: "500002", slug: "ifc_new_roof", name: "IFC New Roof", creatorName: "Islamic Foundation of Canton",
  location: "Canton, MI, United States", latitude: 42.31, longitude: -83.47,
});
const ended = campaign({ id: "500003", slug: "mcws_ramadan_2025", name: "MCWS Ramadan 2025", creatorName: "MCWS", status: "ended", latitude: 42.30, longitude: -83.44 });
const all = [building, expanding, family, otherMasjid, ended];

const canton = { lat: 42.3087, lng: -83.4822 };
const mcws: Venue = { point: canton, place: "MCWS", areaLabel: "Canton Township" };
const EXPANDING_URL = "https://www.launchgood.com/v4/campaign/expanding_our_communitys_future?src=internal_search_discover_mcws";

describe("parseCampaignRef", () => {
  it("reads the slug from a LaunchGood link, ignoring tracking params", () => {
    expect(parseCampaignRef(EXPANDING_URL)).toBe("expanding_our_communitys_future");
    expect(parseCampaignRef("launchgood.com/campaign/abc_def")).toBe("abc_def");
  });
  it("rejects links to other sites or non-campaign LaunchGood pages", () => {
    expect(parseCampaignRef("https://evil.example/v4/campaign/expanding_our_communitys_future")).toBeNull();
    expect(parseCampaignRef("https://www.launchgood.com/discover")).toBeNull();
    expect(parseCampaignRef("not a link at all")).toBeNull();
  });
});

describe("one mosque with several campaigns", () => {
  it("automatic match prefers the masjid account's campaign still raising over its fully funded one", () => {
    const r = pickHostCampaign(all, mcws, null);
    expect(r.host?.id).toBe("154981");
    expect(r.host?.chosen).toBe(false);
  });
  it("keeps the fully funded one when the account has nothing else still raising", () => {
    expect(pickHostCampaign([building, family, otherMasjid], mcws, null).host?.id).toBe("397929");
  });
  it("a pasted link to the fully funded one still wins over the automatic pick", () => {
    expect(pickHostCampaign(all, mcws, "https://www.launchgood.com/v4/campaign/mcws__building_a_beautiful_community").host?.id).toBe("397929");
  });
  it("a pasted link to the masjid's other campaign is accepted and featured instead", () => {
    const check = checkHostChoice(all, EXPANDING_URL, mcws);
    expect(check.ok).toBe(true);
    const r = pickHostCampaign(all, mcws, EXPANDING_URL);
    expect(r.host?.id).toBe("154981");
    expect(r.host?.chosen).toBe(true);
    expect(r.host?.creator).toBe("MCWS");
    expect(r.choiceError).toBeNull();
  });
  it("matches the masjid by its full name through the acronym", () => {
    const r = pickHostCampaign(all, { ...mcws, place: "Muslim Community of the Western Suburbs" }, EXPANDING_URL);
    expect(r.host?.id).toBe("154981");
  });
  it("matches a map listing that gives both names, e.g. from Google", () => {
    expect(pickHostCampaign(all, { ...mcws, place: "MCWS (Muslim Community of Western Suburbs)" }, null).host?.id).toBe("154981");
    expect(pickHostCampaign(all, { ...mcws, place: "Muslim Community of the Western Suburbs - MCWS" }, null).host?.id).toBe("154981");
    expect(pickHostCampaign(all, { ...mcws, place: "Canton Islamic Center" }, null).host).toBeNull();
  });
  it("among several nearby campaigns by the same account, prefers the one still raising money", () => {
    const second = campaign({ ...building, id: "600001", slug: "mcws_second", name: "MCWS Second", fundedPercentage: 20 });
    const r = pickHostCampaign([building, second], mcws, null);
    expect(r.host?.id).toBe("600001");
  });
  it("is never labelled zakat-verified unless LaunchGood says so", () => {
    expect(pickHostCampaign(all, mcws, EXPANDING_URL).host?.zakatVerified).toBe(false);
    const z = campaign({ ...building, id: "600002", slug: "mcws_zakat", zakatVerified: true });
    expect(pickHostCampaign([z], mcws, "600002").host?.zakatVerified).toBe(true);
  });
});

describe("invalid or unrelated links", () => {
  it("rejects a campaign started by someone else, even one that mentions the town", () => {
    const r = checkHostChoice(all, "https://www.launchgood.com/v4/campaign/help_a_family_in_canton", mcws);
    expect(r).toMatchObject({ ok: false, reason: "not_owner" });
  });
  it("rejects another masjid's campaign", () => {
    expect(checkHostChoice(all, "https://www.launchgood.com/v4/campaign/ifc_new_roof", mcws)).toMatchObject({ ok: false, reason: "not_owner" });
  });
  it("rejects ended or unknown campaigns and non-LaunchGood links", () => {
    expect(checkHostChoice(all, "https://www.launchgood.com/v4/campaign/mcws_ramadan_2025", mcws)).toMatchObject({ ok: false, reason: "not_live" });
    expect(checkHostChoice(all, "https://www.launchgood.com/v4/campaign/does_not_exist", mcws)).toMatchObject({ ok: false, reason: "not_live" });
    expect(checkHostChoice(all, "https://gofundme.com/f/mcws", mcws)).toMatchObject({ ok: false, reason: "not_link" });
  });
  it("needs a place name to check ownership", () => {
    expect(checkHostChoice(all, EXPANDING_URL, { ...mcws, place: null })).toMatchObject({ ok: false, reason: "no_place" });
  });
  it("rejects a same-named account far from the screen", () => {
    const toronto: Venue = { point: { lat: 43.65, lng: -79.38 }, place: "MCWS", areaLabel: "Toronto" };
    expect(checkHostChoice(all, EXPANDING_URL, toronto)).toMatchObject({ ok: false, reason: "not_local" });
  });
});

describe("automatic fallback", () => {
  it("an invalid stored link falls back to the automatic match and says why", () => {
    const r = pickHostCampaign(all, mcws, "https://www.launchgood.com/v4/campaign/help_a_family_in_canton");
    expect(r.host?.id).toBe("154981");
    expect(r.host?.chosen).toBe(false);
    expect(r.choiceError).toMatch(/Sarah S/);
  });
  it("no link: automatic match; no match: nothing", () => {
    expect(pickHostCampaign(all, mcws, null).host?.id).toBe("154981");
    expect(pickHostCampaign(all, { ...mcws, place: "Canton" }, null).host).toBeNull();
    expect(pickHostCampaign(all, { ...mcws, point: null }, null).host).toBeNull();
  });
  it('"none" hides it', () => {
    expect(pickHostCampaign(all, mcws, "none")).toEqual({ host: null, choiceError: null });
  });
});

describe("loose name matches never count", () => {
  it("a one-word town name does not match a longer account name that contains it", () => {
    expect(pickHostCampaign(all, { ...mcws, place: "Canton" }, null).host).toBeNull();
    expect(checkHostChoice(all, "https://www.launchgood.com/v4/campaign/ifc_new_roof", { ...mcws, place: "Canton" })).toMatchObject({ ok: false, reason: "not_owner" });
  });
  it("the exact account name still matches", () => {
    expect(pickHostCampaign(all, { ...mcws, place: "Islamic Foundation of Canton" }, null).host?.id).toBe("500002");
  });
});
