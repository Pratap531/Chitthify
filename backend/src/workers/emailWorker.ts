import "dotenv/config";
import { Job, Worker } from "bullmq";

import redis from "../config/redis";
import prisma from "../config/prisma";
import { EmailJobData } from "../queues/emailQueue";
import { sendEmail } from "../services/emailService";

const concurrency = Number(process.env.WORKER_CONCURRENCY || 5);
const hourlyLimit = Number(process.env.HOURLY_EMAIL_LIMIT || 100);
const minEmailDelay = Number(process.env.MIN_EMAIL_DELAY_MS || 1000);

// Redis-backed global minimum delay. Multiple workers share the same timestamp.
async function waitForMinimumDelay() {
  const now = Date.now();

  const waitMs = Number(
    await redis.eval(
      `
      local now = tonumber(ARGV[1])
      local interval = tonumber(ARGV[2])
      local nextAvailable = tonumber(redis.call("GET", KEYS[1]) or "0")
      local sendTime = math.max(now, nextAvailable)
      redis.call("SET", KEYS[1], tostring(sendTime + interval))
      return sendTime - now
      `,
      1,
      "email-scheduler:next-send-at",
      String(now),
      String(minEmailDelay)
    )
  );

  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
}

const worker = new Worker<EmailJobData>(
  "email-send",
  async (job: Job<EmailJobData>) => {
    const email = await prisma.email.findUnique({
      where: { id: job.data.emailId },
      include: { sender: true },
    });

    if (!email) {
      throw new Error(`Email ${job.data.emailId} not found`);
    }

    if (email.status === "SENT") {
      return { skipped: true, reason: "already-sent" };
    }

    if (email.status === "CANCELLED") {
      return { skipped: true, reason: "cancelled" };
    }

    // FAILED is accepted here because BullMQ retries failed attempts. A job that
    // is already SENDING is treated as claimed by another worker and not resent.
    if (email.status !== "SCHEDULED" && email.status !== "FAILED") {
      return {
        skipped: true,
        reason: `email-status-${email.status.toLowerCase()}`,
      };
    }

    // Keep the record SCHEDULED while waiting, so the user can still cancel it.
    await waitForMinimumDelay();

    // Atomically claim the email only if it is still eligible to send. If cancel
    // won the race, this update affects zero rows and the email is not sent.
    const claimResult = await prisma.email.updateMany({
      where: {
        id: email.id,
        status: { in: ["SCHEDULED", "FAILED"] },
      },
      data: {
        status: "SENDING",
        error: null,
      },
    });

    if (claimResult.count === 0) {
      const latest = await prisma.email.findUnique({
        where: { id: email.id },
        select: { status: true },
      });

      return {
        skipped: true,
        reason: latest
          ? `status-${latest.status.toLowerCase()}`
          : "email-not-found",
      };
    }

    try {
      const result = await sendEmail(
        email.sender.email,
        email.recipient,
        email.subject,
        email.body
      );

      await prisma.email.update({
        where: { id: email.id },
        data: {
          status: "SENT",
          sentAt: new Date(),
          error: null,
        },
      });

      console.log(`Email sent: ${email.id}`);
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      await prisma.email.update({
        where: { id: email.id },
        data: {
          status: "FAILED",
          error: message,
        },
      });

      throw error;
    }
  },
  {
    connection: redis,
    concurrency,
    limiter: {
      max: hourlyLimit,
      duration: 60 * 60 * 1000,
    },
  }
);

worker.on("completed", (job) => {
  console.log(`Job completed: ${job.id}`);
});

worker.on("failed", (job, error) => {
  console.error(`Job failed: ${job?.id}`, error.message);
});

console.log(`Email worker started with concurrency ${concurrency}`);
console.log(`Hourly email limit: ${hourlyLimit}`);
console.log(`Minimum email delay: ${minEmailDelay}ms`);
