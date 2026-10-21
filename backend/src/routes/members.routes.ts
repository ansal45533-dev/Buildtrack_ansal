import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { addMemberSchema } from "../schemas/user.schema.js";
import { deleteMember, getMembers, postMember } from "../controllers/members.controller.js";

// Mounted at the API root. Supervisor and Admin only; project access is checked in the service.
export const membersRouter = Router();

const managers = requireRole("SUPERVISOR", "ADMIN");

membersRouter.get("/projects/:id/members", authenticate, managers, getMembers);
membersRouter.post(
  "/projects/:id/members",
  authenticate,
  managers,
  validateBody(addMemberSchema),
  postMember
);
membersRouter.delete("/projects/:id/members/:userId", authenticate, managers, deleteMember);