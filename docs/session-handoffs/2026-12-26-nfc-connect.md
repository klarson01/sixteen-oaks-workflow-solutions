# Sixteen Oaks corporate NFC card | 2026-12-26

Branch feat/nfc-connect from main 58d03d85553e3c5e4f7ff7f8c30db530a714ac5c. Implementation f65b4a189e501914cb715a075534543c3277a77e in netlify/functions/connect.ts. No schema, secrets or customer changes.

- /connect/ and /connect use public settings. /connect/kevin-larson.vcf exports Kevin's contact. Verify the public number accepts texts.
- Consultation requests use the existing production /api/inquiries form with service “Consultation request (NFC card)”. Preferred times are free text and require confirmation. No calendar reservation. Ironwood forwarding depends on existing server configuration. Preview form disabled to prevent live notifications.
- Node 24 mock checks covered method handling, token placement, vCard and preview gating. Review CI and Netlify preview, verify phone import and test an owner-approved submission after release. Check Inbox and Ironwood independently.
- No production change. After release verify https://sixteenoaksllc.com/connect/ before writing the NFC sticker. Roll back by reverting the feature and repoint any deployed stickers to the homepage.
