import { Router, type IRouter } from "express";
import healthRouter from "./health";
import boardsRouter from "./boards";
import adminRouter from "./admin";
import opsRouter from "./ops";
import followsRouter from "./follows";
import communityRouter from "./community";

const router: IRouter = Router();

router.use(healthRouter);
router.use(boardsRouter);
router.use(adminRouter);
router.use(opsRouter);
router.use(followsRouter);
router.use(communityRouter);

export default router;
