import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { deliverPayment } from "../src/lib/delivery";
const connection = new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });
export const deliveryQueue = new Queue("rcon-delivery", { connection });
const worker = new Worker("rcon-delivery", async (job) => {
  const { paymentId } = job.data as { paymentId: string };
  await deliverPayment(paymentId, job.attemptsMade + 1);
}, { connection, concurrency: 3 });
worker.on("failed", (job, err) => {
  console.error(`[delivery] failed ${job?.id}: ${err.message}`);
});
worker.on("completed", (job) => {
  console.log(`[delivery] ok ${job.id}`);
});
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.on(sig, async () => { await worker.close(); await deliveryQueue.close(); connection.disconnect(); process.exit(0); });
}
console.log("[delivery] worker started");
await new Promise(() => {});