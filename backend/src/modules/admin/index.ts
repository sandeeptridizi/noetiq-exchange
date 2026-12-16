import { Router } from "express";
import { adminOf, requireAdmin } from "../../middleware/auth.js";
import { adsRouter } from "./ads.js";
import { billingRouter } from "./billing.js";
import { catalogRouter } from "./catalog.js";
import { contentRouter } from "./content.js";
import { leadsRouter } from "./leads.js";
import { listingsRouter } from "./listings.js";
import { notificationsRouter } from "./notifications.js";
import { overviewRouter } from "./overview.js";
import { adminProfile } from "./profile.js";
import { settingsRouter } from "./settings.js";
import { statsRouter } from "./stats.js";
import { usersRouter } from "./users.js";

/**
 * Mounted at /api/admin. Every route needs a signed-in staff account.
 * Directory and reference data (sellers, buyers, listings, staff, roles,
 * catalog, plans, settings) can be read by any staff member, because most
 * screens show it; everything else, and every write, needs the module's
 * permission, checked inside each router.
 */
export const adminRouter = Router();

adminRouter.use(requireAdmin);
adminRouter.get("/me", async (req, res) => {
  const me = adminOf(req);
  res.json(await adminProfile(me.type, me.id));
});
adminRouter.use(usersRouter);
adminRouter.use(listingsRouter);
adminRouter.use(catalogRouter);
adminRouter.use(leadsRouter);
adminRouter.use(billingRouter);
adminRouter.use(adsRouter);
adminRouter.use(contentRouter);
adminRouter.use(notificationsRouter);
adminRouter.use(settingsRouter);
adminRouter.use(statsRouter);
adminRouter.use(overviewRouter);
