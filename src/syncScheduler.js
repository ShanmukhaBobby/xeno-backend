const cron = require("node-cron");
const { manualSyncAllTenants } = require("./shopifyService");

// Runs every 30 minutes
cron.schedule("*/30 * * * *", async () => {
  console.log("Running scheduled Shopify sync...");
  await manualSyncAllTenants();
});
