function authMiddleware(req, res, next) {
  const token = req.headers["x-auth-token"];
  if (!token || !token.startsWith("dummy-token-")) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  next();
}

module.exports = { authMiddleware };
