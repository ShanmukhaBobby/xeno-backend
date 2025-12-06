const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const { PrismaClient } = require("@prisma/client");
const { authMiddleware } = require("./authMiddleware");
const { getMetrics, getOrdersByDate } = require("./metricsController");
const { manualSyncAllTenants } = require("./shopifyService");
require("./syncScheduler");

dotenv.config();

const app = express();
const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());

// SIMPLE AUTH
app.post("/auth/login", async (req, res) => {
  const { email } = req.body;
  if (!email || !email.includes("@")) {
    return res.status(400).json({ message: "Invalid email" });
  }
  const token = "dummy-token-" + email;
  return res.json({ token });
});

// Tenant onboarding
app.post("/api/tenants", authMiddleware, async (req, res) => {
  const { name, identifier, shopDomain, accessToken } = req.body;
  try {
    const tenant = await prisma.tenant.create({
      data: { name, identifier, shopDomain, accessToken }
    });
    res.json(tenant);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error creating tenant" });
  }
});

// Metrics
app.get("/api/:tenantId/metrics", authMiddleware, getMetrics);
app.get("/api/:tenantId/orders-by-date", authMiddleware, getOrdersByDate);

// Manual sync
app.post("/api/sync", authMiddleware, async (req, res) => {
  try {
    await manualSyncAllTenants();
    res.json({ message: "Sync started" });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Sync failed" });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log("Backend running on port", PORT);
});
