const jwt = require("jsonwebtoken");

// ============================================
// Verify JWT Token
// ============================================
exports.protect = (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace("Bearer ", "");

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Not authorized, no token",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // Attach user info to request
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: "Not authorized, token failed",
    });
  }
};


// ============================================
// PC (Process Coordinator) lock
// PC ka token sirf /api/pc/* aur /api/auth/* pe chalega, baaki sab APIs pe 403.
// Token na ho ya galat ho to yeh kuch nahi karta — wo kaam route ka "protect" karta hai.
// ============================================
const PC_ALLOWED_PREFIXES = ["/api/pc", "/api/auth"];

exports.blockPcOutsidePcRoutes = (req, res, next) => {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) return next();

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return next();
  }

  if (decoded?.role !== "pc") return next();
  if (PC_ALLOWED_PREFIXES.some((p) => req.path === p || req.path.startsWith(p + "/"))) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: "PC users can only access the pending dashboard.",
  });
};

// ============================================
// Check Module Access
// ============================================
exports.checkModuleAccess = (requiredModule) => {
  return (req, res, next) => {
    const { assignedModule, role } = req.user;

    // Admin has access to all modules
    if (role === "admin" || assignedModule === "all") {
      return next();
    }

    // Check if user has access to required module
    if (assignedModule !== requiredModule) {
      return res.status(403).json({
        success: false,
        message: `Access denied. You don't have permission to access ${requiredModule} module.`,
        allowedModule: assignedModule,
      });
    }

    next();
  };
};