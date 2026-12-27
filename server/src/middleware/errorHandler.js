function notFound(req, res, next) {
  res.status(404).json({ message: `Route ${req.originalUrl} not found` });
}

function errorHandler(error, req, res, next) {
  console.error(error);

  if (error.name === "CastError") {
    return res.status(400).json({ message: "Invalid resource ID" });
  }

  if (error.code === 11000) {
    return res.status(409).json({ message: "A record with that value already exists" });
  }

  if (error.name === "ValidationError") {
    const fields = Object.values(error.errors).map((item) => item.message);
    return res.status(400).json({ message: "Validation failed", errors: fields });
  }

  if (error.name === "MulterError") {
    return res.status(400).json({ message: error.code === "LIMIT_FILE_SIZE" ? "Attachment must be 5 MB or smaller" : error.message });
  }

  res.status(error.status || 500).json({
    message: error.message || "Internal server error",
  });
}

module.exports = { notFound, errorHandler };
