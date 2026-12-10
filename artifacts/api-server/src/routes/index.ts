import { Router, type IRouter } from "express";
import healthRouter from "./health";
import boardsRouter from "./boards";
import adminRouter from "./admin";
import opsRouter from "./ops";
import followsRouter from "./follows";
import communityRouter from "./community";
import v2Router from "./v2";
import needIconsRouter from "./need-icons";

const router: IRouter = Router();

router.use(healthRouter);
router.use(boardsRouter);
router.use(adminRouter);
router.use(opsRouter);
router.use(followsRouter);
router.use(communityRouter);
router.use(v2Router);
router.use(needIconsRouter);

export default router;
