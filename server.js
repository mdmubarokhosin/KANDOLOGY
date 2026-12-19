/**
 * KANDOLOGY production server.
 *
 * Works on Hostinger Node.js Web Hosting: set this file as the startup
 * file (or use `npm start` which runs `next start`). The server listens
 * on the PORT provided by the hosting environment.
 */
const { createServer } = require("http");
const next = require("next");

const port = parseInt(process.env.PORT || "3000", 10);
const hostname = process.env.HOSTNAME || "0.0.0.0";

const app = next({ dev: false, hostname, port });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    createServer((req, res) => {
      handle(req, res);
    }).listen(port, () => {
      console.log(`KANDOLOGY is running on http://${hostname}:${port}`);
    });
  })
  .catch((err) => {
    console.error("Failed to start KANDOLOGY:", err);
    process.exit(1);
  });
