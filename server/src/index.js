require("dotenv").config();
const app = require("./app");
const connectDatabase = require("./config/db");

const port = process.env.PORT || 5000;

connectDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`TaskFlow API listening on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error("Unable to start server:", error.message);
    process.exit(1);
  });
