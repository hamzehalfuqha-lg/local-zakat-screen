import { Router, type IRouter } from "express";
import { readIconImage } from "../lib/campaigns/need-icons";

/** Card illustrations drawn for real campaigns. URLs carry ?v=<hash>, so they can be cached for long. */
const router: IRouter = Router();

router.get("/need-icons/:id", async (req, res) => {
  const img = await readIconImage(req.params.id);
  if (!img) {
    res.status(404).end();
    return;
  }
  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader("Cache-Control", "public, max-age=604800, immutable");
  res.end(img);
});

export default router;
