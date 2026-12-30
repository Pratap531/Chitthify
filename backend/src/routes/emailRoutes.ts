import { Router } from "express";

import {
  scheduleEmail,
  cancelScheduledEmail,
  getScheduledEmails,
  getSentEmails,
  getEmailById,
  getSenders,
} from "../controllers/emailController";

const router = Router();

router.post("/schedule", scheduleEmail);
router.post("/:id/cancel", cancelScheduledEmail);
router.get("/scheduled", getScheduledEmails);
router.get("/sent", getSentEmails);
router.get("/senders", getSenders);
router.get("/:id", getEmailById);

export default router;
