import { Router, type IRouter } from "express";
import {
  GetServerMetricHistoryParams,
  GetServerMetricHistoryResponse,
  GetServerMetricsResponse,
} from "@workspace/api-zod";
import {
  getServerMetricHistory,
  getServerMetrics,
} from "../lib/server-status-monitor";

const router: IRouter = Router();

router.get("/server-metrics", async (_req, res): Promise<void> => {
  const metrics = await getServerMetrics();
  res.json(GetServerMetricsResponse.parse(metrics));
});

router.get("/server-metrics/:slug/:range", async (req, res): Promise<void> => {
  const parsed = GetServerMetricHistoryParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const metrics = await getServerMetricHistory(
    parsed.data.slug,
    parsed.data.range,
  );
  if (!metrics) {
    res.status(404).json({ error: "Server not found" });
    return;
  }

  res.json(GetServerMetricHistoryResponse.parse(metrics));
});

export default router;
