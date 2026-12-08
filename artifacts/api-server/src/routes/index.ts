import { Router, type IRouter } from "express";
import healthRouter from "./health";
import boardsRouter from "./boards";

const router: IRouter = Router();

router.use(healthRouter);
router.use(boardsRouter);

export default router;
