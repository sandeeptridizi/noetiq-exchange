import { Router } from "express";
import { requireSeller } from "../middleware/auth.js";
import { analyticsRouter } from "./analytics/routes.js";
import { authRouter } from "./auth/routes.js";
import { billingRouter } from "./billing/routes.js";
import { leadRouter } from "./leads/routes.js";
import { listingRouter } from "./listings/routes.js";
import { metaRouter } from "./meta/routes.js";
import { notificationRouter } from "./notifications/routes.js";
import { profileRouter } from "./profile/routes.js";
import { projectRouter } from "./projects/routes.js";
import { uploadRouter } from "./uploads/routes.js";
import { visitRouter } from "./visits/routes.js";

export const apiRouter = Router();

apiRouter.use("/auth/seller", authRouter);
apiRouter.use("/meta", metaRouter);

const seller = Router();
seller.use(requireSeller);
seller.use("/me", profileRouter);
seller.use("/uploads", uploadRouter);
seller.use("/listings", listingRouter);
seller.use("/projects", projectRouter);
seller.use("/leads", leadRouter);
seller.use("/site-visits", visitRouter);
seller.use("/notifications", notificationRouter);
seller.use("/analytics", analyticsRouter);
seller.use("/billing", billingRouter);
apiRouter.use("/seller", seller);
