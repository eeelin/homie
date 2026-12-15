import { relative } from "node:path";
import { junit } from "node:test/reporters";

// Node 24 emits top-level cases without a suite and drops declaration lines.
// Carry the line through Node's XML escaping alongside the relative file path.
async function* withLocations(events) {
  for await (const event of events) {
    const { file, line } = event.data;
    if (file && (event.type === "test:pass" || event.type === "test:fail")) {
      const location = relative(process.cwd(), file) + (line ? `:${line}` : "");
      yield { ...event, data: { ...event.data, file: location } };
    } else {
      yield event;
    }
  }
}

export default async function* report(events) {
  const suite = { unit: "Unit", integration: "Integration", e2e: "E2E" }[process.env.TEST_SUITE];
  if (!suite) throw new Error("Set TEST_SUITE to unit, integration or e2e.");
  for await (const xml of junit(withLocations(events))) {
    yield xml.replace(/^<testsuites>/, `<testsuites><testsuite name="${suite}">`)
      .replace(/^<\/testsuites>/, "</testsuite></testsuites>")
      .replace(/(<testcase [^>]*? file="[^"]+):(\d+)"/g, '$1" line="$2"');
  }
}
