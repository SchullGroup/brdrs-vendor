// Runs before the app starts. The design branch publishes as a demo on made-up data (see demo/README.md); every other build skips this.
if (process.env.NEXT_PUBLIC_DEMO === "1") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- it has to finish before the first request, and other builds must leave it out
  require("../demo/index.mjs");
}
