// Prints a browser-eval payload that runs the plugin's own discovery + month queries and returns the raw rows.
import { DISCOVERY_QUERY, discover } from "../../src/discovery";
import { monthQueries } from "../../src/model";
import { tagsFrom } from "../../src/settings";

const [year, month] = (process.argv[2] ?? "2026-12").split("-").map(Number);
console.log(`void (window.__jgPreview = (async function () {
  var api = logseq.api, out = { month: { year: ${year}, month: ${month} } };
  out.props = await api.datascript_query(${JSON.stringify(DISCOVERY_QUERY)});
  out.queriesFor = null;
  return out;
})())`);
// Second phase needs discovery first; export helpers for preview-render.
export { discover, monthQueries, tagsFrom };
