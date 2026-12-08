import { Router, type IRouter } from "express";
import { GetCommunityParams, GetCommunityResponse } from "@workspace/api-zod";
import { buildCommunity } from "../lib/community";

const router: IRouter = Router();

router.get("/community/:area", async (req, res) => {
  const { area } = GetCommunityParams.parse(req.params);
  const community = await buildCommunity(area);
  if (!community) {
    res.status(404).json({ error: "We don't have a community page for that area yet." });
    return;
  }
  res.json(GetCommunityResponse.parse(community));
});

export default router;
