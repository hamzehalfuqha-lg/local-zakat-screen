import { Router, type IRouter } from "express";
import healthRouter from "./health";
import boardsRouter from "./boards";
import scansRouter from "./scans";

const router: IRouter = Router();

router.use(healthRouter);
router.use(boardsRouter);
router.use(scansRouter);

export default router;
