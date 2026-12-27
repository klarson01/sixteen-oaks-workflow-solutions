import type { Config, Context } from "@netlify/functions";
import { readContent } from "./_shared/store";
import { formKey } from "./_shared/form-key";
import { formToken } from "./_shared/secrets";

export const config: Config = {
  path: ["/connect", "/connect/", "/connect/kevin-larson.vcf"],
};

const headers = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function icon(path: string) {
  return `<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="${path}"/></svg>`;
}

export default async function (request: Request, context: Context) {
  if (!["GET", "HEAD"].includes(request.method))
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const head = request.method === "HEAD";
  try {
    const { content: { settings } } = await readContent(context);
    const digits = settings.phone.replace(/\D/g, "");
    const number = digits.length === 10 ? "+1" + digits : "+" + digits;
    const email = settings.publicEmail.trim().replace(/[\r\n]/g, "");
    if (new URL(request.url).pathname.endsWith(".vcf")) {
      const card = [
        "BEGIN:VCARD", "VERSION:3.0", "N:Larson;Kevin;;;", "FN:Kevin Larson",
        "ORG:Sixteen Oaks Workflow Solutions", "TITLE:Founder",
        "TEL;TYPE=WORK,VOICE:" + number,
        "EMAIL;TYPE=INTERNET,WORK:" + email.replace(/[\\,;]/g, "\\$&"),
        "URL:https://sixteenoaksllc.com/", "END:VCARD", "",
      ].join("\r\n");
      return new Response(head ? null : card, { headers: {
        ...headers, "Content-Type": "text/vcard; charset=utf-8",
        "Content-Disposition": 'attachment; filename="Kevin-Larson.vcf"',
      }});
    }

    const live = context.deploy.context === "production";
    const token = live ? formToken(await formKey(context)) : "";
    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#070806">
<title>Kevin Larson | Sixteen Oaks Workflow Solutions</title>
<style>
*{box-sizing:border-box}
body{--gold:#e8c384;--brass:#b78a43;--ink:#070806;--paper:#f0e9dc;
margin:0;color:var(--paper);background:radial-gradient(ellipse at 50% 0,#1d281d,transparent 65%),var(--ink);
font:16px/1.5 system-ui,sans-serif;min-height:100svh;padding:clamp(12px,4.5vw,54px) 12px}
main{position:relative;margin:auto;max-width:468px;padding:26px clamp(16px,5vw,32px) 18px;
background:linear-gradient(150deg,#1d231e,#10130f 48%,#0e100d);border:1px solid #80653c;
border-radius:18px;box-shadow:inset 0 0 0 5px #0b0e0a,0 22px 70px #0008;text-align:center}
i{position:absolute;width:9px;height:9px;border-radius:50%;background:linear-gradient(130deg,#7d5a25,#f3dcae 45%,#31210e 46% 56%,#b78a43 57%,#dcb774);box-shadow:0 0 0 2px #070806}
i:nth-child(odd){left:13px}i:nth-child(even){right:13px}i:nth-child(-n+2){top:13px}i:nth-child(n+3){bottom:13px}
a,summary,button{cursor:pointer;color:inherit;text-decoration:none;touch-action:manipulation}
:focus-visible{outline:3px solid #f3dcae;outline-offset:3px}
.brand{position:relative;display:block;width:75%;max-width:242px;aspect-ratio:1128/360;overflow:hidden;margin:2px auto 24px}
.brand img{position:absolute;width:136.17%;left:-14.54%;top:-85.28%;filter:brightness(0) saturate(100%) invert(83%) sepia(29%) saturate(605%) hue-rotate(349deg) brightness(97%)}
h1{font:normal clamp(34px,10vw,46px)/1.08 Georgia,serif;letter-spacing:-1px;margin:0}
p{margin:8px 0 20px;color:#c6c5b7;font-size:14px}
.primary,nav a,summary,footer a{display:flex;align-items:center;justify-content:center;gap:9px;min-height:50px}
.primary{width:100%;background:linear-gradient(110deg,#c3934a,#f3dcae 45%,#dcb774);color:var(--ink);font:650 16px system-ui;border:0;border-radius:9px}
nav{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0 20px}
nav a{border:1px solid #535647;background:#1d2320;border-radius:9px;font-size:14px;flex-wrap:wrap;gap:6px;padding:8px 0}
nav svg,summary,footer a:hover{color:var(--gold)}
details{border-block:1px solid #51432e;text-align:left}
summary{justify-content:flex-start;font-weight:600;list-style:none;min-height:62px;font-size:16px}
summary::-webkit-details-marker{display:none}
summary:after{content:"+";margin-left:auto;font-size:23px;font-weight:400}
details[open] summary:after{content:"−"}
label{display:block;font-size:14px;margin:13px 0}
input:not([hidden]),textarea{font:16px system-ui;color:var(--paper);display:block;width:100%;margin-top:5px;padding:11px;border-radius:6px;background:#070806;border:1px solid #81765c}
textarea{resize:vertical}
button:disabled{cursor:default;background:#c0bbad}
footer{display:flex;justify-content:space-around;gap:6px;margin-top:5px;font-size:14px}
footer a{gap:5px}footer span{color:var(--gold)}
address{font-style:normal;color:#c4bcaa;font-size:13px;overflow-wrap:anywhere;padding:6px 0 9px}
address a{display:inline-block;padding:4px}
@media(max-width:360px){nav a{flex-direction:column}footer{flex-wrap:wrap}summary{font-size:14px}}
</style></head>
<body><main><i></i><i></i><i></i><i></i>
<a class="brand" href="/"><img src="/assets/sixteen-oaks-logo.png" alt="Sixteen Oaks Workflow Solutions"></a>
<h1>Kevin Larson</h1><p>Founder &nbsp;·&nbsp; Monroe, Wisconsin</p>
<a class="primary" href="/connect/kevin-larson.vcf" download="Kevin-Larson.vcf">${icon("M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M13 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M19 7v6 M16 10h6")}Save contact</a>
<nav aria-label="Contact Kevin">
<a href="tel:${number}">${icon("M5 3h4l1 5-2 2c1 3 3 5 6 6l2-2 5 1v4q0 2-3 2C10 20 4 14 3 6q0-3 2-3Z")}Call</a>
<a href="sms:${number}">${icon("M3 5h18v13H9l-6 4Z M8 10h8 M8 14h5")}Text</a>
<a href="mailto:${escapeHtml(encodeURIComponent(email).replace('%40','@'))}">${icon("M2 5h20v14H2Z M2 6l10 7L22 6")}Email</a>
</nav>
<details><summary>${icon("M3 5h18v16H3Z M7 3v4 M17 3v4 M3 10h18 M8 15h2")}Request a consultation</summary>
<p>Suggest a time and tell me what you’re working on. I’ll email you to confirm.</p>
<form method="post" action="/api/inquiries"><fieldset ${live ? "" : "disabled"} style="margin:0;border:0;padding:0;min-width:0">
<input type="hidden" name="formToken" value="${escapeHtml(token)}">
<input type="hidden" name="service" value="Consultation request (NFC card)">
<input type="hidden" name="website" autocomplete="off" tabindex="-1">
<label>Your name<input name="name" autocomplete="name" maxlength="120" required></label>
<label>Email<input name="email" type="email" autocomplete="email" maxlength="254" required></label>
<label>Phone (optional)<input name="phone" type="tel" autocomplete="tel" maxlength="40"></label>
<label>Project and preferred times, including time zone<textarea name="message" rows="4" minlength="10" maxlength="3000" required></textarea></label>
<button class="primary" type="submit" ${live ? "" : "disabled"}>Send request</button>
<p>${live ? "We’ll use these details to respond to your request." : "Preview only. Sending is disabled."}</p>
</fieldset></form></details>
<footer><a href="/work/">View our work <span aria-hidden="true">↗</span></a><a href="/services/">Explore services <span aria-hidden="true">↗</span></a></footer>
<address>${escapeHtml(settings.phone)}<br>${escapeHtml(email)}</address>
</main></body></html>`;
    return new Response(head ? null : html, { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
  } catch {
    return new Response(head ? null : "Contact page unavailable. Please try again shortly.", { status: 503, headers });
  }
}
