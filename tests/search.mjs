import assert from "node:assert/strict";
import { readFile, mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderDocument } from "../scripts/render-document.mjs";
const { render } = await import("../.build/tests/src/entry-server.js");
const { searchPaths, sitemapXml, SITE_ORIGIN } = await import("../.build/tests/src/content/search.js");
const { serviceFaqs } = await import("../.build/tests/src/content/faq.js");
const { default: search } = await import("../.build/tests/netlify/functions/search.js");
const { default: site } = await import("../.build/tests/netlify/functions/site.js");
const { storeFor } = await import("../.build/tests/netlify/functions/_shared/store.js");
const content = JSON.parse(await readFile("src/content/seed.json", "utf8"));
const template = await readFile("index.html", "utf8");
content.settings.notificationEmail = "private-notifications@example.test";
content.projects.push({ ...structuredClone(content.projects[0]), id: "private", slug: "private-project", title: "PRIVATE DRAFT", status: "draft" });
content.projects[0].title = 'A & B </script><script>alert("x")</script>';
const path = "/work/" + content.projects[0].slug + "/";
const page = render(path, content);
const html = renderDocument(template, page);
assert.equal(page.canonicalUrl, SITE_ORIGIN + path);
const schemaText = html.match(/<script type="application\/ld\+json" data-site-schema="">([\s\S]*?)<\/script>/)[1];
const schema = JSON.parse(schemaText);
assert.ok(!schemaText.includes("<"), "Saved text cannot break out of the JSON-LD element");
assert.ok(!schemaText.includes(content.settings.notificationEmail), "Private notification settings are never serialized");
assert.ok(!schemaText.includes("PRIVATE DRAFT"));
assert.equal(schema["@graph"].find(node => node["@type"] === "WebPage").name, page.title);
assert.equal(schema["@graph"].find(node => node["@type"] === "Organization").email, content.settings.publicEmail);
const organization = schema["@graph"].find(node => node["@type"] === "Organization" && node["@id"]?.endsWith("#organization"));
assert.equal(organization.founder.name, "Kevin Larson");
assert.deepEqual(organization.areaServed.map(area => area.name), ["Wisconsin", "Northern Illinois"]);
assert.equal(organization.contactPoint.email, content.settings.publicEmail);
assert.ok(schema["@graph"].some(node => node["@type"] === "OfferCatalog"));
assert.equal(schema["@graph"].filter(node => node["@type"] === "Service").length, 8);
const projectEntity = schema["@graph"].find(node => node["@type"] === "CreativeWork");
assert.equal(projectEntity.name, content.projects[0].title);
assert.equal(projectEntity.creator["@id"], SITE_ORIGIN + "/#organization");
assert.equal(projectEntity.about.name, content.projects[0].title);
assert.equal(projectEntity.about.description, content.projects[0].business);
const intelligence = render("/real-estate-intelligence/", content, "test-form-token");
assert.equal(intelligence.notFound, false);
assert.equal(intelligence.canonicalUrl, SITE_ORIGIN + "/real-estate-intelligence/");
for (const title of ["Buyer Analyzer", "Seller Analyzer", "Multifamily Analyzer", "Rental Analyzer", "Commercial Analyzer"])
  assert.ok(intelligence.html.includes(title), "All analyzer summaries render without JavaScript");
assert.ok(intelligence.html.includes("free 14-day trial"));
assert.ok(intelligence.html.includes('<option selected="">Real Estate Intelligence / early access</option>'));
assert.ok(!intelligence.html.includes("chatgpt.site"), "Owner-private prototype links are not offered to public visitors");
assert.ok(searchPaths(content).includes("/real-estate-intelligence/"));
const acquisition = render("/business-acquisition-intelligence/", content, "test-form-token");
assert.equal(acquisition.notFound, false);
assert.equal(acquisition.canonicalUrl, SITE_ORIGIN + "/business-acquisition-intelligence/");
assert.ok(acquisition.html.includes("Business Acquisition Intelligence"));
assert.ok(acquisition.html.includes("?next=acquisition"));
assert.ok(acquisition.html.includes('<option selected="">Business Acquisition Intelligence</option>'));
assert.ok(searchPaths(content).includes("/business-acquisition-intelligence/"));
assert.ok(intelligence.html.includes('href="/business-acquisition-intelligence/"'));
assert.ok(!intelligence.html.includes("Six analyzers"));

for (const slug of ["websites", "practical-ai", "custom-workflows", "crm-lead-management", "digital-marketing", "business-intelligence", "technology-consulting", "hosting-support"]) {
  const path = "/services/" + slug + "/";
  const detail = render(path, content);
  assert.equal(detail.notFound, false);
  assert.equal(detail.canonicalUrl, SITE_ORIGIN + path);
  assert.ok(searchPaths(content).includes(path));
  assert.ok(detail.html.includes('href="/business-assessment/"'));
}
for (const industryPath of ["/industries/", "/industries/automotive-fleet/", "/industries/contractors-home-services/", "/industries/retail-local-businesses/","/industries/professional-services/","/industries/manufacturing-distribution/","/industries/real-estate-property-management/"]) {
  const industry = render(industryPath, content);
  assert.equal(industry.notFound, false);
  assert.equal(industry.canonicalUrl, SITE_ORIGIN + industryPath);
  assert.ok(searchPaths(content).includes(industryPath));
  assert.ok(industry.html.includes('href="/business-assessment/"'));
}
for (const showcasePath of ["/work/showcase/ironwood/","/work/showcase/real-estate-intelligence/","/work/showcase/business-acquisition-intelligence/","/work/showcase/canopy-forge/","/work/showcase/aethralion/"]) {
  const study = render(showcasePath, content);
  assert.equal(study.notFound, false);
  assert.equal(study.canonicalUrl, SITE_ORIGIN + showcasePath);
  assert.ok(searchPaths(content).includes(showcasePath));
  assert.ok(study.html.includes('href="/business-assessment/"'));
  assert.ok(render("/work/",content).html.includes('href="' + showcasePath + '"'));
}
assert.ok(render("/work/showcase/canopy-forge/",content).html.includes("In development"));
assert.ok(render("/work/showcase/aethralion/",content).html.includes("In development"));
assert.equal(render("/work/showcase/missing/",content).notFound,true);
const servicesPage = render("/services/", content);
const servicesHtml = renderDocument(template, servicesPage);
const servicesSchemaText = servicesHtml.match(/<script type="application\/ld\+json" data-site-schema="">([\s\S]*?)<\/script>/)[1];
const servicesSchema = JSON.parse(servicesSchemaText);
const faqEntity = servicesSchema["@graph"].find(node => node["@type"] === "FAQPage");
assert.equal(faqEntity.mainEntity.length, serviceFaqs.length);
for (const [index, item] of serviceFaqs.entries()) {
  assert.equal(faqEntity.mainEntity[index].name, item.question);
  assert.equal(faqEntity.mainEntity[index].acceptedAnswer.text, item.answer);
  assert.ok(servicesHtml.includes(item.question), "FAQ question is visible on the Services page");
  assert.ok(servicesHtml.includes(item.answer), "FAQ answer is visible on the Services page");
}
assert.match(html, /<meta name="robots" content="index, follow">/);
assert.equal((html.match(/rel="canonical"/g) ?? []).length, 1);
assert.match(html, /<meta property="og:url" content="https:\/\/sixteenoaksllc\.com\/work\/rays-mobile-repair\/">/);
assert.match(html, /<meta\s+property="og:image"\s+content="https:\/\/sixteenoaksllc\.com\/assets\/sixteen-oaks-social-share\.jpg"/);
assert.match(html, /<meta name="twitter:card" content="summary_large_image"/);
assert.ok(html.includes('<meta name="twitter:title" content="' + page.title.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;") + '">'));
assert.ok(html.includes('<meta name="twitter:description" content="' + page.description + '">'));
assert.match(renderDocument(template, page, { noIndex: true }), /content="noindex, nofollow"/);
for (const missing of ["/work/private-project/", "/work/does-not-exist/", "/unknown/"]) {
  const missingPage = render(missing, content);
  const missingHtml = renderDocument(template, missingPage);
  assert.equal(missingPage.notFound, true);
  assert.match(missingHtml, /content="noindex, nofollow"/);
  assert.ok(!missingHtml.includes('rel="canonical"') && !missingHtml.includes('data-site-schema'));
}
const context = { deploy: { context: "production", id: "search-test" }, site: { id: "search-fixture" } };
const store = storeFor(context);
await store.setJSON("content", content);
const request = (path, method = "GET") => new Request(SITE_ORIGIN + path, { method });
let response = await search(request("/sitemap.xml"), context);
assert.equal(response.status, 200);
assert.match(response.headers.get("Content-Type"), /application\/xml/);
const xml = await response.text();
assert.equal(xml, sitemapXml(searchPaths(content)));
assert.ok(xml.includes(SITE_ORIGIN + path));
for (const forbidden of ["private-project", "/admin", "private-notifications", "netlify.app", "<lastmod>"])
  assert.ok(!xml.includes(forbidden));
// Publication changes are reflected on the next request, with no rebuild or stale seed list.
content.projects[1].status = "published";
await store.setJSON("content", content);
assert.ok((await (await search(request("/sitemap.xml"), context)).text()).includes("/work/private-project/"));
content.projects[1].status = "draft";
await store.setJSON("content", content);
assert.ok(!(await (await search(request("/sitemap.xml"), context)).text()).includes("/work/private-project/"));
const robots = await (await search(request("/robots.txt"), context)).text();
assert.ok(robots.includes("Sitemap: " + SITE_ORIGIN + "/sitemap.xml"));
assert.ok(robots.includes("User-agent: OAI-SearchBot\nAllow: /"), "ChatGPT search crawler is explicitly allowed");
assert.ok(robots.includes("User-agent: GPTBot\nAllow: /"), "Existing model-training crawler access remains allowed");
assert.ok(!robots.includes("Disallow: /admin") && !robots.includes("Disallow: /api/\n"), "Allow admin noindex discovery and public uploaded images");
const preview = { ...context, deploy: { context: "deploy-preview", id: "preview-search" } };
for (const path of ["/robots.txt", "/sitemap.xml"]) {
  response = await search(request(path), preview);
  assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow");
  const body = await response.text();
  assert.ok(path === "/robots.txt" ? body.includes("Disallow: /\n") : !body.includes("<loc>"));
  assert.equal(await (await search(request(path, "HEAD"), context)).text(), "");
}
response = await site(new Request("https://sixteenoaks.netlify.app/work/?source=test"), context);
assert.equal(response.status, 301);
assert.equal(response.headers.get("Location"), SITE_ORIGIN + "/work/?source=test");
assert.equal((await search(request("/sitemap.xml", "POST"), context)).status, 405);
assert.equal((await site(request("/", "POST"), context)).status, 405);
// Run before npm build in CI without depending on, or modifying, a real build shell.
const runtimeFixture = await mkdtemp(join(tmpdir(), "sixteen-oaks-search-"));
await mkdir(join(runtimeFixture, ".build"));
await writeFile(join(runtimeFixture, ".build/template.html"), template);
const previousDirectory = process.cwd();
try {
  process.chdir(runtimeFixture);
  response = await site(new Request("https://deploy-preview-6--sixteenoaks.netlify.app/"), preview);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow");
  assert.ok((await response.text()).includes('rel="canonical" href="' + SITE_ORIGIN + '/"'));
  response = await site(request("/work/private-project/"), context);
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow");
  response = await site(request("/", "HEAD"), context);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("X-Robots-Tag"), null);
  assert.equal(await response.text(), "");
} finally {
  process.chdir(previousDirectory);
  await rm(runtimeFixture, { recursive: true });
}
console.log("Passed: canonical URLs, safe public-only business schema, live sitemap publication changes, draft exclusion, preview noindex, robots image access, alias redirects, and HEAD responses.");
