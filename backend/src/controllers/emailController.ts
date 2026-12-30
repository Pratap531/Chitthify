import { Request, Response } from "express";

import prisma from "../config/prisma";
import { emailQueue } from "../queues/emailQueue";

export async function scheduleEmail(req: Request, res: Response) {
  try {
    const { recipient, subject, body, scheduledAt, senderId } = req.body;

    if (!recipient || !subject || !body || !scheduledAt) {
      return res.status(400).json({
        error: "recipient, subject, body and scheduledAt are required",
      });
    }

    const scheduledDate = new Date(scheduledAt);

    if (Number.isNaN(scheduledDate.getTime())) {
      return res.status(400).json({
        error: "scheduledAt must be a valid date",
      });
    }

    let sender;

    if (senderId) {
      sender = await prisma.sender.findUnique({ where: { id: senderId } });

      if (!sender) {
        return res.status(404).json({ error: "Sender not found" });
      }
    } else {
      const defaultSenderEmail = process.env.ETHEREAL_USER;

      if (!defaultSenderEmail) {
        return res.status(500).json({
          error: "ETHEREAL_USER is not configured",
        });
      }

      sender = await prisma.sender.upsert({
        where: { email: defaultSenderEmail },
        update: {},
        create: {
          email: defaultSenderEmail,
          name: "Ethereal Sender",
        },
      });
    }

    const email = await prisma.email.create({
      data: {
        recipient,
        subject,
        body,
        scheduledAt: scheduledDate,
        senderId: sender.id,
      },
    });

    const delay = Math.max(0, scheduledDate.getTime() - Date.now());

    try {
      await emailQueue.add(
        "send-email",
        { emailId: email.id },
        {
          delay,
          jobId: email.id,
        }
      );
    } catch (queueError) {
      const message =
        queueError instanceof Error ? queueError.message : String(queueError);

      await prisma.email.update({
        where: { id: email.id },
        data: {
          status: "FAILED",
          error: `Failed to queue email: ${message}`,
        },
      });

      throw queueError;
    }

    return res.status(201).json({
      message: "Email scheduled successfully",
      email,
    });
  } catch (error) {
    console.error("Schedule email error:", error);

    return res.status(500).json({ error: "Failed to schedule email" });
  }
}

/**
 * Cancel an email only while it is still SCHEDULED.
 * The conditional update is atomic: if the worker has already claimed the
 * email and changed it to SENDING, this endpoint will not overwrite that state.
 */
export async function cancelScheduledEmail(
  req: Request<{ id: string }>,
  res: Response
) {
  const emailId = req.params.id;

  try {
    const updateResult = await prisma.email.updateMany({
      where: {
        id: emailId,
        status: "SCHEDULED",
      },
      data: {
        status: "CANCELLED",
        error: null,
      },
    });

    if (updateResult.count === 0) {
      const existingEmail = await prisma.email.findUnique({
        where: { id: emailId },
        include: { sender: true },
      });

      if (!existingEmail) {
        return res.status(404).json({ error: "Email not found" });
      }

      // Make repeat cancellation requests idempotent.
      if (existingEmail.status === "CANCELLED") {
        return res.status(200).json({
          message: "Email was already cancelled",
          email: existingEmail,
        });
      }

      if (existingEmail.status === "SENDING") {
        return res.status(409).json({
          error: "This email is already being sent and can no longer be cancelled",
          status: existingEmail.status,
        });
      }

      return res.status(409).json({
        error: `Only scheduled emails can be cancelled. Current status: ${existingEmail.status}`,
        status: existingEmail.status,
      });
    }

    // PostgreSQL is the source of truth. Removing the BullMQ job saves work
    // when it is still waiting/delayed; the worker also checks DB status before
    // sending, so cancellation remains safe if the job has already become active.
    try {
      const job = await emailQueue.getJob(emailId);

      if (job) {
        const state = await job.getState();
        if (state !== "active" && state !== "completed" && state !== "failed") {
          await job.remove();
        }
      }
    } catch (queueError) {
      console.warn(
        `Could not remove BullMQ job ${emailId}; worker status guard will prevent sending if it has not started`,
        queueError
      );
    }

    const cancelledEmail = await prisma.email.findUnique({
      where: { id: emailId },
      include: { sender: true },
    });

    if (!cancelledEmail) {
      return res.status(404).json({ error: "Email not found" });
    }

    return res.status(200).json({
      message: "Email cancelled successfully",
      email: cancelledEmail,
    });
  } catch (error) {
    console.error("Cancel scheduled email error:", error);

    return res.status(500).json({ error: "Failed to cancel email" });
  }
}

export async function getScheduledEmails(_req: Request, res: Response) {
  try {
    const emails = await prisma.email.findMany({
      where: {
        status: { in: ["SCHEDULED", "SENDING"] },
      },
      include: { sender: true },
      orderBy: { scheduledAt: "asc" },
    });

    return res.json(emails);
  } catch (error) {
    console.error("Get scheduled emails error:", error);

    return res.status(500).json({ error: "Failed to fetch scheduled emails" });
  }
}

export async function getSentEmails(_req: Request, res: Response) {
  try {
    const emails = await prisma.email.findMany({
      where: {
        status: { in: ["SENT", "FAILED", "CANCELLED"] },
      },
      include: { sender: true },
      orderBy: { createdAt: "desc" },
    });

    return res.json(emails);
  } catch (error) {
    console.error("Get sent emails error:", error);

    return res.status(500).json({ error: "Failed to fetch email history" });
  }
}

export async function getEmailById(
  req: Request<{ id: string }>,
  res: Response
) {
  try {
    const email = await prisma.email.findUnique({
      where: { id: req.params.id },
      include: { sender: true },
    });

    if (!email) {
      return res.status(404).json({ error: "Email not found" });
    }

    return res.json(email);
  } catch (error) {
    console.error("Get email error:", error);

    return res.status(500).json({ error: "Failed to fetch email" });
  }
}

export async function getSenders(_req: Request, res: Response) {
  try {
    const senders = await prisma.sender.findMany({
      orderBy: { createdAt: "asc" },
    });

    return res.json(senders);
  } catch (error) {
    console.error("Get senders error:", error);

    return res.status(500).json({ error: "Failed to fetch senders" });
  }
}
