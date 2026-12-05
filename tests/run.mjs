import { build } from "esbuild";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
await mkdir(".build/tests", { recursive: true });
await build({
  entryPoints: [
    "src/admin/invitation.ts",
    "src/content/homepage.ts",
    "src/content/portfolio-drafts.ts",
    "src/content/faq.ts",
    "src/app/lib/images.ts",
    "src/content/search.ts",
    "netlify/functions/search.ts",
    "netlify/functions/site.ts",
    "netlify/functions/opportunity.ts",
    "src/content/opportunity.ts",
    "netlify/functions/admin.ts",
    "netlify/functions/inquiries.ts",
    "netlify/functions/analytics.ts",
    "netlify/functions/_shared/analytics.ts",
    "netlify/functions/_shared/auth.ts",
    "netlify/functions/_shared/store.ts",
    "netlify/functions/_shared/launch.ts",
    "netlify/functions/_shared/secrets.ts",
    "netlify/functions/_shared/form-key.ts",
    "src/content/validation.ts",
    "src/entry-server.tsx",
  ],
  outdir: ".build/tests",
  outbase: ".",
  bundle: true,
  platform: "node",
  format: "esm",
  packages: "external",
  splitting: true,
  jsx: "automatic",
  alias: { "@netlify/blobs": resolve("tests/blobs-fixture.mjs") },
});
const { default: admin } =
  await import("../.build/tests/netlify/functions/admin.js");
const { default: submit } =
  await import("../.build/tests/netlify/functions/inquiries.js");
const { default: track } =
  await import("../.build/tests/netlify/functions/analytics.js");
const { formKey } =
  await import("../.build/tests/netlify/functions/_shared/form-key.js");
const { canAdmin } =
  await import("../.build/tests/netlify/functions/_shared/auth.js");
const { secretKey, seal, unseal, formToken, verifyFormToken } =
  await import("../.build/tests/netlify/functions/_shared/secrets.js");
const { validateContent } =
  await import("../.build/tests/src/content/validation.js");
const { render } = await import("../.build/tests/src/entry-server.js");
const seed = JSON.parse(await readFile("src/content/seed.json", "utf8"));
const { prepareWebsiteDrafts } = await import("../.build/tests/src/content/portfolio-drafts.js");
const prepared = prepareWebsiteDrafts(seed);
assert.equal(prepared.length, 2);
assert.ok(prepared.every(p => p.status === "draft" && !p.cover.src));
const withDrafts = validateContent({...seed, projects: [...seed.projects, ...prepared]});
assert.equal(prepareWebsiteDrafts(withDrafts).length, 0);
for (const draft of prepared) {
  assert.ok(!render("/work/", withDrafts).html.includes(draft.title));
  assert.equal(render("/work/" + draft.slug + "/", withDrafts).notFound, true);
  assert.throws(() => validateContent({...seed, projects: [...seed.projects, {...draft,status:"published"}]}));
}
assert.deepEqual(prepareWebsiteDrafts({...seed,projects:[...seed.projects,{...prepared[0],title:"Existing copy"}]}).map(p=>p.slug), ["heidi-larson-real-estate"]);
const key = randomBytes(32).toString("base64");
const env = {
  SIXTEEN_OAKS_SECRET_KEY: key,
  SIXTEEN_OAKS_ADMIN_EMAILS: "owner@example.com",
};
globalThis.Netlify = {
  env: { get: (name) => env[name] },
  context: { url: "https://example.test", cookies: { get: () => null } },
};
const context = {
  deploy: { context: "deploy-preview", id: "test-deploy" },
  site: { url: "https://example.test" },
};
const owner = {
  id: "owner",
  email: "owner@example.com",
  confirmedAt: new Date().toISOString(),
};
assert.equal(canAdmin(owner, ""), false);
assert.equal(
  canAdmin({ ...owner, confirmedAt: undefined }, env.SIXTEEN_OAKS_ADMIN_EMAILS),
  false,
);
assert.equal(
  canAdmin(
    { ...owner, email: "other@example.com" },
    env.SIXTEEN_OAKS_ADMIN_EMAILS,
  ),
  false,
);
assert.equal(canAdmin(owner, env.SIXTEEN_OAKS_ADMIN_EMAILS), true);
function request(path, method = "GET", body, origin = "https://example.test") {
  return new Request("https://example.test/api/admin/" + path, {
    method,
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
assert.equal((await admin(request("content"), context)).status, 401);
assert.equal(
  (await admin(request("content", "PUT", {}, "https://attacker.test"), context))
    .status,
  403,
);
// Identity getUser verifies the presented session at the Identity user endpoint.
globalThis.netlifyIdentityContext = {
  url: "https://example.test/.netlify/identity",
  token: "test-session",
};
globalThis.fetch = async () =>
  Response.json({
    id: owner.id,
    email: owner.email,
    confirmed_at: owner.confirmedAt,
    app_metadata: {},
    user_metadata: {},
  });
let response = await admin(request("content"), context);
assert.equal(response.status, 200);
let initial = await response.json();
assert.equal(initial.etag, "seed");
const content = structuredClone(initial.content);
const draft = {
  ...content.projects[0],
  id: "second-project",
  slug: "second-project",
  title: "Second project",
  status: "draft",
};
content.projects.push(draft);
assert.equal(validateContent(content).projects.length, 2);
assert.equal(render("/work/second-project/", content).notFound, true);
assert.ok(!render("/work/", content).html.includes("Second project"));
content.projects[1].status = "published";
assert.equal(render("/work/second-project/", content).notFound, false);
assert.ok(render("/work/", content).html.includes("Second project"));
response = await admin(
  request("content", "PUT", { content, etag: "seed" }),
  context,
);
assert.equal(response.status, 200);
const saved = await response.json();
assert.equal(
  (await admin(request("content", "PUT", { content, etag: "seed" }), context))
    .status,
  409,
);
const unsafe = structuredClone(content);
unsafe.projects[0].website = "javascript:alert(1)";
assert.throws(() => validateContent(unsafe));
unsafe.projects[0].website = "https://safe.test";
unsafe.projects[0].cover.src = "/assets/../secret.png";
assert.throws(() => validateContent(unsafe));
const renamed = structuredClone(content);
renamed.projects[0].slug = "changed";
assert.equal(
  (
    await admin(
      request("content", "PUT", { content: renamed, etag: saved.etag }),
      context,
    )
  ).status,
  400,
);
const secret = " password with spaces ";
assert.equal(unseal(seal(secret)), secret);
assert.throws(() => unseal(seal(secret) + "bad"));
const now = Date.now();
const token = formToken(undefined, now - 2000);
assert.ok(verifyFormToken(token));
assert.equal(verifyFormToken(token + "tamper"), null);
assert.equal(
  verifyFormToken(formToken(undefined, now - 3 * 60 * 60 * 1000)),
  null,
);
assert.equal(verifyFormToken(formToken(undefined, now + 10000)), null);
const form = new URLSearchParams({
  formToken: formToken(await formKey(context), now - 2000),
  name: "Test inquiry",
  email: "visitor@example.com",
  message: "Please tell me more about your services.",
});
function submission(body) {
  return new Request("https://example.test/api/inquiries", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
}
function analyticsEvent(body, origin = "https://example.test", userAgent = "Browser") {
  return new Request("https://example.test/api/analytics", {
    method: "POST",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      "User-Agent": userAgent,
    },
    body: JSON.stringify(body),
  });
}
const analyticsSession = "123e4567-e89b-42d3-a456-426614174000";
assert.equal(
  (
    await track(
      analyticsEvent({
        kind: "pageview",
        path: "/",
        session: analyticsSession,
        referrer: "https://www.google.com/search?q=workflow",
      }),
      context,
    )
  ).status,
  204,
);
assert.equal(
  (
    await track(
      analyticsEvent({
        kind: "pageview",
        path: "/services/",
        session: analyticsSession,
        referrer: "https://example.test/",
      }),
      context,
    )
  ).status,
  204,
);
assert.equal(
  (
    await track(
      analyticsEvent({
        kind: "form_start",
        path: "/services/",
        session: analyticsSession,
      }),
      context,
    )
  ).status,
  204,
);
assert.equal(
  (
    await track(
      analyticsEvent(
        { kind: "pageview", path: "/", session: analyticsSession },
        "https://attacker.test",
      ),
      context,
    )
  ).status,
  403,
);
assert.equal(
  (
    await track(
      analyticsEvent(
        { kind: "pageview", path: "/", session: crypto.randomUUID() },
        "https://example.test",
        "ExampleBot/1.0",
      ),
      context,
    )
  ).status,
  204,
);
assert.equal((await submit(submission(form), context)).status, 200);
assert.equal((await submit(submission(form), context)).status, 200);
let inbox = await (await admin(request("inbox"), context)).json();
assert.equal(inbox.length, 1);
assert.equal(inbox[0].notification, "not-configured");
assert.equal(
  (
    await admin(
      request("inbox/" + inbox[0].id, "PATCH", { status: "read" }),
      context,
    )
  ).status,
  200,
);
assert.equal(
  (await (await admin(request("inbox"), context)).json())[0].status,
  "read",
);
const analytics = await (
  await admin(request("analytics?days=30"), context)
).json();
assert.equal(analytics.environment, "preview");
assert.equal(analytics.days, 30);
assert.equal(analytics.totals.sessions, 1);
assert.equal(analytics.totals.pageViews, 2);
assert.equal(analytics.totals.inquiries, 1);
assert.equal(analytics.totals.conversionRate, 100);
assert.equal(analytics.actions.formStarts, 1);
assert.deepEqual(
  analytics.topPages.map((page) => [page.path, page.views]),
  [
    ["/", 1],
    ["/services/", 1],
  ],
);
assert.deepEqual(analytics.sources, [{ label: "Google", sessions: 1 }]);
assert.equal(analytics.privacy.cookies, false);
assert.equal(analytics.privacy.personalIdentifiers, false);
assert.ok(!JSON.stringify(analytics).includes(analyticsSession));
assert.ok(!JSON.stringify(analytics).includes("workflow"));
console.log(
  "Passed: first-party sessions, page views, sources, lead actions, conversions, origin checks, bot filtering, and personal-data redaction.",
);
assert.equal(
  (
    await submit(
      submission(
        new URLSearchParams({ ...Object.fromEntries(form), formToken: "bad" }),
      ),
      context,
    )
  ).status,
  400,
);
const mail = {
  enabled: true,
  host: "smtp.example.com",
  port: 587,
  username: "owner@example.com",
  from: "owner@example.com",
  password: secret,
  etag: "seed",
};
// Reproduce the deployed configuration: only the mixed-case key name exists.
// Readiness and saving must use the same resolver as encryption/decryption.
delete env.SIXTEEN_OAKS_SECRET_KEY;
assert.equal(
  (await (await admin(request("mail"), context)).json()).encryptionReady,
  false,
);
assert.equal((await admin(request("mail", "PUT", mail), context)).status, 400);
env.Sixteen_Oaks_Secret_Key = key;
assert.deepEqual(secretKey(), Buffer.from(key, "base64"));
assert.equal(
  (await (await admin(request("mail"), context)).json()).encryptionReady,
  true,
);
response = await admin(request("mail", "PUT", mail), context);
assert.equal(response.status, 200);
const mailResult = await response.json();
assert.equal(mailResult.passwordConfigured, true);
assert.equal(mailResult.password, undefined);
assert.equal(mailResult.encryptedPassword, undefined);
const publicMail = await (await admin(request("mail"), context)).json();
assert.equal(publicMail.password, undefined);
assert.equal(publicMail.encryptedPassword, undefined);
assert.equal(JSON.stringify(publicMail).includes(key), false);
const aliasEncrypted = seal(secret);
assert.equal(unseal(aliasEncrypted), secret);
// Prefer the canonical name without silently overriding an explicit empty key.
env.SIXTEEN_OAKS_SECRET_KEY = randomBytes(32).toString("base64");
assert.deepEqual(
  secretKey(),
  Buffer.from(env.SIXTEEN_OAKS_SECRET_KEY, "base64"),
);
env.SIXTEEN_OAKS_SECRET_KEY = "";
assert.throws(() => secretKey(), /Server setup is incomplete/);
env.SIXTEEN_OAKS_SECRET_KEY = key;
delete env.Sixteen_Oaks_Secret_Key;
assert.equal(unseal(aliasEncrypted), secret);
assert.equal(
  (
    await admin(
      request("mail", "PUT", { ...mail, password: "", etag: "seed" }),
      context,
    )
  ).status,
  409,
);
const isolated = {
  ...context,
  deploy: { context: "production", id: "live-deploy" },
};
assert.equal(
  (await (await admin(request("content"), isolated)).json()).content.projects
    .length,
  1,
);
assert.equal(
  (await (await admin(request("inbox"), isolated)).json()).length,
  0,
);
console.log(
  "Passed: admin authorization, CSRF, project visibility, persistence, save conflicts, safe links/images, encryption, signed form tokens, duplicate submission protection, inbox status, email credential redaction, preview isolation.",
);

// The finder must not invent a live result, spend on rejected requests, or send inquiries itself.
const { default: finder, reserveRequest } =
  await import("../.build/tests/netlify/functions/opportunity.js");
const { exampleOpportunity, opportunityBrief } =
  await import("../.build/tests/src/content/opportunity.js");
const finderToken = formToken(await formKey(context), Date.now() - 2000);
const finderInput = {
  business: "Service business",
  challenge: "Following up on estimates after a busy day.",
  formToken: finderToken,
};
const finderRequest = (body = finderInput, origin = "https://example.test") =>
  new Request("https://example.test/api/opportunity", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
assert.equal(
  (await finder(finderRequest(finderInput, "https://other.test"), context))
    .status,
  403,
);
assert.equal(
  (await finder(finderRequest({ ...finderInput, formToken: "fake" }), context))
    .status,
  400,
);
assert.equal(
  (await finder(finderRequest({ ...finderInput, business: "bad" }), context))
    .status,
  400,
);
assert.equal((await finder(finderRequest(), context)).status, 503);
env.OPENAI_BASE_URL = "https://gateway.example.test/v1";
env.OPENAI_API_KEY = "fixture-only";
let calls = 0;
globalThis.fetch = async (url, options) => {
  calls++;
  assert.equal(url, "https://gateway.example.test/v1/chat/completions");
  const body = JSON.parse(options.body);
  assert.equal(body.store, false);
  assert.equal(body.model, "gpt-4.1-mini");
  assert.equal(
    JSON.parse(body.messages[1].content).challenge,
    finderInput.challenge,
  );
  return Response.json({
    choices: [
      {
        finish_reason: "stop",
        message: { content: JSON.stringify(exampleOpportunity) },
      },
    ],
  });
};
let found = await finder(finderRequest(), context);
assert.equal(found.status, 200);
assert.deepEqual((await found.json()).suggestion, exampleOpportunity);
assert.equal(calls, 1);
globalThis.fetch = async () =>
  Response.json({
    choices: [
      {
        finish_reason: "stop",
        message: { content: '{"title":"<script>alert(1)</script>"}' },
      },
    ],
  });
assert.equal((await finder(finderRequest(), context)).status, 503);
const quotaContext = {
  ...context,
  deploy: { context: "deploy-preview", id: "quota-test" },
};
for (let i = 0; i < 100; i++)
  assert.equal(await reserveRequest(quotaContext, "2098-01-01"), true);
assert.equal(await reserveRequest(quotaContext, "2098-01-01"), false);
assert.equal(await reserveRequest(quotaContext, "2099-01-01"), true);
const brief = opportunityBrief(
  finderInput.business,
  finderInput.challenge,
  exampleOpportunity,
);
assert.ok(
  brief.includes(finderInput.challenge) &&
    brief.includes("AI-generated starting point"),
);
assert.ok(
  opportunityBrief(
    finderInput.business,
    finderInput.challenge,
    exampleOpportunity,
    true,
  ).includes("example"),
);
console.log(
  "Passed: AI input and origin checks, missing configuration, bounded gateway request, response validation, daily quota, and inquiry handoff.",
);

const { invitationFragment } =
  await import("../.build/tests/src/admin/invitation.js");
assert.equal(
  invitationFragment(
    "https://sixteenoaks.netlify.app/#invite_token=fixture-invite",
    "https://deploy-preview-2--sixteenoaks.netlify.app",
  ),
  "#invite_token=fixture-invite",
);
assert.equal(
  invitationFragment(
    "https://deploy-preview-2--sixteenoaks.netlify.app/#recovery_token=fixture-recovery",
    "https://deploy-preview-2--sixteenoaks.netlify.app",
  ),
  "#recovery_token=fixture-recovery",
);
assert.throws(() =>
  invitationFragment(
    "https://attacker.example/#invite_token=fixture",
    "https://deploy-preview-2--sixteenoaks.netlify.app",
  ),
);
assert.throws(() =>
  invitationFragment(
    "https://sixteenoaks.netlify.app/",
    "https://deploy-preview-2--sixteenoaks.netlify.app",
  ),
);
// Reproduce the SDK claims-only fallback. Never infer confirmation from a JWT.
globalThis.netlifyIdentityContext = {
  url: "https://example.test/.netlify/identity",
  token: "context-token",
  user: { sub: "owner", email: owner.email, app_metadata: { roles: [] } },
};
let verificationCalls = 0;
globalThis.fetch = async (url, options) => {
  const auth = options.headers.Authorization;
  if (auth === "Bearer context-token") return new Response("", { status: 401 });
  verificationCalls++;
  assert.equal(String(url), "https://example.test/.netlify/identity/user");
  if (auth !== "Bearer confirmed-user-session")
    return new Response("", { status: 401 });
  return Response.json({
    id: owner.id,
    email: owner.email,
    confirmed_at: owner.confirmedAt,
    app_metadata: { roles: [] },
  });
};
const sessionRequest = (token) =>
  new Request("https://example.test/api/admin/content", {
    headers: { Cookie: "nf_jwt=" + token },
  });
assert.equal(
  (await admin(sessionRequest("confirmed-user-session"), context)).status,
  200,
);
assert.equal(verificationCalls, 1);
assert.equal((await admin(sessionRequest("forged"), context)).status, 401);
globalThis.fetch = async (url, options) =>
  options.headers.Authorization === "Bearer context-token"
    ? new Response("", { status: 401 })
    : Response.json({
        id: "other",
        email: "other@example.com",
        confirmed_at: owner.confirmedAt,
      });
const notAllowed = await admin(sessionRequest("other-session"), context);
assert.equal(notAllowed.status, 403);
assert.match(await notAllowed.text(), /email is not on the website admin list/);
globalThis.fetch = async () => new Response("", { status: 401 });
assert.equal((await admin(sessionRequest("expired"), context)).status, 401);
console.log(
  "Passed: invitation link validation and confirmed no-role login with claims-only SDK fallback; forged, expired, and non-owner sessions stay blocked.",
);

const { storeFor } =
  await import("../.build/tests/netlify/functions/_shared/store.js");
const nextPreview = {
  ...context,
  deploy: { context: "deploy-preview", id: "replacement-deploy" },
};
assert.deepEqual(
  await storeFor(nextPreview).get("content", { type: "json" }),
  await storeFor(context).get("content", { type: "json" }),
);
assert.equal(
  await storeFor({
    ...context,
    deploy: { context: "production", id: "replacement-live" },
  }).get("content", { type: "json" }),
  null,
);
console.log(
  "Passed: saved preview content persists through deployment updates and stays separate from production.",
);

// Homepage edits survive save/read/render without resetting existing customer content.
const { defaultHomepage } = await import("../.build/tests/src/content/homepage.js");
const homeContext = { ...context, deploy: { context: "branch-deploy", id: "homepage-test" } };
globalThis.netlifyIdentityContext = { url: "https://example.test/.netlify/identity", token: "test-session" };
globalThis.fetch = async () => Response.json({ id: owner.id, email: owner.email, confirmed_at: owner.confirmedAt, app_metadata: {}, user_metadata: {} });
const legacyRead = await (await admin(request("content"), homeContext)).json();
assert.ok(render("/", legacyRead.content).html.includes("main-street-preview.webp"));
assert.equal(await storeFor(homeContext).get("content", { type: "json" }), null, "Reading old content does not write migration data");
const homeContent = structuredClone(legacyRead.content);
homeContent.homepage = structuredClone(defaultHomepage);
homeContent.homepage.headline = "Your day, simplified.";
homeContent.homepage.communityDescription = "Custom Main Street description from the admin.";
homeContent.homepage.communityImage.caption = "Local businesses.\nLasting relationships.";
homeContent.homepage.services[0].description = "Website services edited by Kevin.";
homeContent.homepage.closingNote = "Let’s start with your business.";
homeContent.homepage.heroImage.src = "/api/media/11111111-1111-4111-8111-111111111111";
homeContent.settings.featuredProjectId = homeContent.projects[0].id;
const homeSave = await admin(request("content", "PUT", { content: homeContent, etag: legacyRead.etag }), homeContext);
assert.equal(homeSave.status, 200);
const homeSaved = await homeSave.json();
const homeReloaded = await (await admin(request("content"), homeContext)).json();
assert.deepEqual(homeReloaded.content.homepage, homeContent.homepage);
assert.deepEqual(homeReloaded.content.projects, legacyRead.content.projects);
assert.equal(homeReloaded.content.settings.publicEmail, legacyRead.content.settings.publicEmail);
const homeHtml = render("/", homeReloaded.content).html;
for (const copy of ["Your day, simplified.", "Custom Main Street description from the admin.", "Website services edited by Kevin.", "Local businesses."])
  assert.ok(homeHtml.includes(copy), `Saved copy reaches public HTML: ${copy}`);
assert.ok(homeHtml.includes('src="/api/media/11111111-1111-4111-8111-111111111111"'));
assert.ok(!homeHtml.includes("oak-landscape-768.webp"), "Uploaded hero must not use default photo srcset");
assert.ok(homeHtml.includes('id="featured-work-title"'), "Selected published project is connected to homepage");
const noFeature = structuredClone(homeReloaded.content);
noFeature.settings.featuredProjectId = "";
assert.ok(!render("/", noFeature).html.includes('id="featured-work-title"'));
const oldClient = structuredClone(homeReloaded.content);
delete oldClient.homepage;
oldClient.settings.phone = "608.555.1234";
const oldSave = await admin(request("content", "PUT", {content: oldClient, etag: homeSaved.etag}), homeContext);
assert.equal(oldSave.status, 200);
assert.deepEqual((await oldSave.json()).content.homepage, homeContent.homepage, "Legacy clients using this API preserve homepage fields");
assert.equal((await admin(request("content", "PUT", {content: homeContent, etag: homeSaved.etag}), homeContext)).status, 409);
for (const mutate of [
  h => { h.communityImage.src = "https://attacker.example/image.webp"; },
  h => { h.closingImage.src = '/assets/../../secret.webp'; },
  h => { h.heroImage.alt = ''; },
  h => { h.services.pop(); },
  h => { h.headline = 'x'.repeat(61); },
]) {
  const invalid = structuredClone(homeContent); mutate(invalid.homepage);
  assert.throws(() => validateContent(invalid));
}
const escaped = structuredClone(homeContent);
escaped.homepage.headline = '<script>alert(1)</script>';
assert.ok(!render("/", validateContent(escaped)).html.includes('<script>alert(1)</script>'));
console.log("Passed: homepage defaults, admin save/read/render, existing content preservation, legacy clients, conflicts, safe images, HTML escaping, and featured-project controls.");


// Responsive images keep saved originals and only transform this site's public assets.
const { imageSrcSet } = await import("../.build/tests/src/app/lib/images.js");
function imageCandidates(value) {
  assert.ok(value, "Responsive image candidates exist");
  return value.split(", ").map((candidate) => {
    const [address, descriptor] = candidate.split(" ");
    const url = new URL(address, "https://example.test");
    assert.equal(url.origin, "https://example.test");
    assert.equal(url.pathname, "/.netlify/images");
    assert.equal(url.searchParams.get("fm"), "webp");
    assert.equal(descriptor, url.searchParams.get("w") + "w");
    return url;
  });
}
const upload = homeContent.homepage.heroImage.src;
for (const src of ["/assets/sixteen-oaks-logo.png", upload]) {
  const candidates = imageCandidates(imageSrcSet(src, 1254));
  assert.ok(candidates.length > 1, "Phones and larger displays get different sizes");
  assert.ok(candidates.every(url => url.searchParams.get("url") === src));
  assert.ok(candidates.every(url => Number(url.searchParams.get("w")) <= 1254), "Never upscale the source");
}
for (const src of ["https://other.test/photo.jpg", "//other.test/photo.jpg", "/api/admin/content", "/assets/../private.png", "/assets/logo.svg"])
  assert.equal(imageSrcSet(src, 1000), undefined, "Unsupported sources keep their original src");
assert.equal(imageSrcSet("/assets/photo.jpg", NaN), undefined);
const uploadedHeroTag = homeHtml.match(/<img\b[^>]*src="\/api\/media\/[^"]+"[^>]*>/)?.[0];
assert.ok(uploadedHeroTag, "The saved uploaded hero is rendered");
const uploadedSrcSet = uploadedHeroTag.match(/srcset="([^"]+)"/i)?.[1].replaceAll("&amp;", "&");
assert.ok(imageCandidates(uploadedSrcSet).every(url => url.searchParams.get("url") === upload), "Uploaded hero variants use the uploaded photo, not the default");
const openingParagraph = homeHtml.match(/<p\b[^>]*class="hero-description"[^>]*>/)?.[0];
assert.ok(openingParagraph && !openingParagraph.includes("data-hero"), "Opening paragraph is not hidden by entrance animations");
console.log("Passed: responsive local and uploaded images, original fallback URLs, bounded dimensions, and immediate opening content.");

await import("./backup.mjs");
await import("./launch.mjs");
await import("./search.mjs");
