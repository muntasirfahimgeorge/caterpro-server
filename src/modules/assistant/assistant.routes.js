import { Router } from "express";
import { chatWithAssistant } from "./assistant.controller.js";

const router = Router();

router.post("/chat", chatWithAssistant);

export default router;