import { Router, type IRouter } from "express";
import healthRouter from "./health";
import serverMetricsRouter from "./server-metrics";

const router: IRouter = Router();

router.use(healthRouter);
router.use(serverMetricsRouter);

export default router;
