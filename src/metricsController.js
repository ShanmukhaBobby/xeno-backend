const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function getMetrics(req, res) {
  const tenantId = parseInt(req.params.tenantId, 10);

  try {
    const totalCustomers = await prisma.customer.count({ where: { tenantId } });
    const totalOrders = await prisma.order.count({ where: { tenantId } });
    const revenueAgg = await prisma.order.aggregate({
      _sum: { totalPrice: true },
      where: { tenantId }
    });
    const totalRevenue = revenueAgg._sum.totalPrice || 0;

    const topCustomers = await prisma.customer.findMany({
      where: { tenantId },
      orderBy: { totalSpent: "desc" },
      take: 5
    });

    res.json({
      totalCustomers,
      totalOrders,
      totalRevenue,
      topCustomers
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error fetching metrics" });
  }
}

async function getOrdersByDate(req, res) {
  const tenantId = parseInt(req.params.tenantId, 10);
  const { startDate, endDate } = req.query;

  try {
    const orders = await prisma.order.findMany({
      where: {
        tenantId,
        createdAt: {
          gte: startDate ? new Date(startDate) : undefined,
          lte: endDate ? new Date(endDate) : undefined
        }
      },
      orderBy: { createdAt: "asc" }
    });

    const grouped = {};
    for (const o of orders) {
      const dateKey = o.createdAt.toISOString().slice(0, 10);
      if (!grouped[dateKey]) grouped[dateKey] = { date: dateKey, count: 0, revenue: 0 };
      grouped[dateKey].count += 1;
      grouped[dateKey].revenue += o.totalPrice;
    }

    res.json(Object.values(grouped));
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error fetching orders by date" });
  }
}

module.exports = { getMetrics, getOrdersByDate };
