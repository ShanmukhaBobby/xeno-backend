const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const fetch = require("node-fetch");

async function fetchShopify(endpoint, shopDomain, accessToken) {
  const url = `https://${shopDomain}/admin/api/2024-01/${endpoint}`;
  const res = await fetch(url, {
    headers: {
      "X-Shopify-Access-Token": accessToken,
      "Content-Type": "application/json"
    }
  });
  if (!res.ok) {
    throw new Error(`Shopify error: ${res.status}`);
  }
  return res.json();
}

async function syncTenant(tenant) {
  const { id: tenantId, shopDomain, accessToken } = tenant;

  // Products
  const productsData = await fetchShopify("products.json", shopDomain, accessToken);
  for (const p of productsData.products) {
    const price = p.variants?.[0]?.price ? parseFloat(p.variants[0].price) : 0;
    await prisma.product.upsert({
      where: { shopifyId: String(p.id) },
      update: { title: p.title, price },
      create: {
        tenantId,
        shopifyId: String(p.id),
        title: p.title,
        price
      }
    });
  }

  // Customers
  const customersData = await fetchShopify("customers.json", shopDomain, accessToken);
  for (const c of customersData.customers) {
    await prisma.customer.upsert({
      where: { shopifyId: String(c.id) },
      update: {
        email: c.email,
        firstName: c.first_name,
        lastName: c.last_name,
        totalSpent: parseFloat(c.total_spent || 0)
      },
      create: {
        tenantId,
        shopifyId: String(c.id),
        email: c.email,
        firstName: c.first_name,
        lastName: c.last_name,
        totalSpent: parseFloat(c.total_spent || 0)
      }
    });
  }

  // Orders
  const ordersData = await fetchShopify("orders.json?status=any", shopDomain, accessToken);
  for (const o of ordersData.orders) {
    let customerRecord = null;
    if (o.customer) {
      customerRecord = await prisma.customer.findUnique({
        where: { shopifyId: String(o.customer.id) }
      });
    }

    await prisma.order.upsert({
      where: { shopifyId: String(o.id) },
      update: {
        totalPrice: parseFloat(o.total_price || 0),
        createdAt: new Date(o.created_at)
      },
      create: {
        tenantId,
        shopifyId: String(o.id),
        totalPrice: parseFloat(o.total_price || 0),
        createdAt: new Date(o.created_at),
        customerId: customerRecord ? customerRecord.id : null
      }
    });
  }

  console.log(`Synced tenant ${tenant.identifier}`);
}

async function manualSyncAllTenants() {
  const tenants = await prisma.tenant.findMany();
  for (const t of tenants) {
    try {
      await syncTenant(t);
    } catch (e) {
      console.error("Error syncing tenant", t.id, e.message);
    }
  }
}

module.exports = { manualSyncAllTenants };
