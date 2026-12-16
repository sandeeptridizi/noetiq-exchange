import { Router } from "express";
import { requireBuyer, requireSeller } from "../middleware/auth.js";
import { adminAuthRouter } from "./admin/auth.js";
import { adminRouter } from "./admin/index.js";
import { analyticsRouter } from "./analytics/routes.js";
import { authRouter } from "./auth/routes.js";
import { billingRouter } from "./billing/routes.js";
import { buyerAuthRouter } from "./buyer/auth.js";
import { buyerRouter } from "./buyer/routes.js";
import { leadRouter } from "./leads/routes.js";
import { listingRouter } from "./listings/routes.js";
import { metaRouter } from "./meta/routes.js";
import { notificationRouter } from "./notifications/routes.js";
import { overviewRouter } from "./overview/routes.js";
import { profileRouter } from "./profile/routes.js";
import { projectRouter } from "./projects/routes.js";
import { publicRouter } from "./public/routes.js";
import { uploadRouter } from "./uploads/routes.js";
import { visitRouter } from "./visits/routes.js";

export const apiRouter = Router();

apiRouter.use("/auth/seller", authRouter);
apiRouter.use("/auth/buyer", buyerAuthRouter);
apiRouter.use("/auth/admin", adminAuthRouter);
apiRouter.use("/meta", metaRouter);
apiRouter.use("/public", publicRouter);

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
seller.use("/overview", overviewRouter);
apiRouter.use("/seller", seller);

const buyer = Router();
buyer.use(requireBuyer);
buyer.use(buyerRouter);
apiRouter.use("/buyer", buyer);

apiRouter.use("/admin", adminRouter);
