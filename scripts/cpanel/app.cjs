// cPanel "Application startup file". Keep this folder private, never inside public_html.
process.chdir(__dirname);
import("./setup.mjs")
  .then(({ prepareWebsite }) => prepareWebsite(__dirname))
  .then((ready) => (ready ? import("./.output/server/index.mjs") : null))
  .catch((error) => {
    console.error("[startup]", error);
    process.exitCode = 1;
  });
