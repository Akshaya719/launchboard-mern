require("dotenv").config();
const app = require("./app");
const connectDatabase = require("./config/db");

const port = process.env.PORT || 5051;

if (process.env.NODE_ENV === "production" && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  console.error("JWT_SECRET must be set to at least 32 characters in production");
  process.exit(1);
}

connectDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`LaunchBoard API listening on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error("Unable to start server:", error.message);
    process.exit(1);
  });
