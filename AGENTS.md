# Sixteen Oaks website project instructions

## Cross-product ecosystem governance

Before changing product messaging, integrations, identity, AI services, or shared functionality, consult:
- [Technology Ecosystem Blueprint](docs/architecture/ECOSYSTEM-BLUEPRINT.md)
- [Infrastructure Inventory](docs/architecture/INFRASTRUCTURE-INVENTORY.md)
- [Ecosystem Development Rules](docs/architecture/DEVELOPMENT-RULES.md)
- [AI Collaboration Protocol](docs/architecture/AI-COLLABORATION.md): ChatGPT/Claude GitHub coordination and handoffs.

Sixteen Oaks is the parent cross-industry business; Aethralion is specialized for real estate. Keep Ironwood, Canopy Forge, Real Estate Intelligence, and customer deployments independently owned. This website repo contains governance references only; it is not authorization to move another product's code, data, credentials or deployment here. Update inventory and ADRs as ownership and integrations change.


## Scope and isolation

- This repository belongs to the Sixteen Oaks Workflow Solutions website.
- Follow the user's standard: one customer has its own repository, hosting site, domain configuration, and forms/configuration boundary.
- Keep Aethralion and customer application code, credentials, settings, forms, and operational data in their own projects.
- Portfolio screenshots and descriptions explicitly selected for the website are marketing content. Do not import a customer's source tree or deployment configuration.
- Preserve the existing public/orbitdesk/ update files and their URLs during marketing-site work. The user must specifically request changes to that update feed.

## Approved design

- Kevin selected the Main Street homepage layout on September 14, 2026 as the direction going forward: arched oak hero, four-service strip, Main Street photo/cream panel, and countryside closing banner. Preserve it unless he requests a change.
- Homepage copy and photos are managed through the existing admin Homepage tab. Preserve saved content and use defaults only for workspaces that do not yet have homepage settings.

- Midnight Brass is the approved corporate palette (December 4, 2026), superseding teal/copper. Preserve supplied logo proportions, page layout and restrained motion. Corporate tokens: primary #070806, secondary #10130f, panels #1d2320, brass #b78a43, light gold #e8c384, text #f0e9dc, muted #9c8a6e. Metallic gradient stops: #7d5a25, #e8c384, #b78a43, #f3dcae, #9a6f30, #dcb774. Use shared CSS tokens; legacy copper token names are compatibility aliases, not permission to restore copper. Check contrast for text on both dark and light surfaces. Preserve intentional seasonal overrides and independent product identities. Do not change the corporate palette without explicit owner approval. Review desktop/mobile and public routes before publishing.
- Keep working system and footer reduced-motion controls, native keyboard access, responsive navigation, and complete HTML for no-JavaScript visitors.
- Use existing page components and shared styles. Keep the four public page routes stable.
- Preserve confirmed copy and contact details. Do not invent testimonials, client outcomes, metrics, or completed projects.
- Keep visible copy in plain language for small-business owners.
- The contact experience includes an inquiry form plus email and phone links. Show success only after the inquiry is saved. Email delivery is separate and must never be implied when unconfigured or failed.
- Admin identities are server-authorized independently from editable public contact and notification email addresses. Never expose SMTP credentials in client responses.

## Development and review

- Use Node 24, npm, and the committed package-lock.json. Preserve existing dependency versions unless the task requires changing them.
- Work on a feature branch and prepare a pull request for review. Follow the user's current authorization for merging or publishing.
- Run npm run build before handing off a change; it includes type checks, both build stages, static page generation, and validation.
- Treat GitHub as the source of truth. Do not copy the ChatGPT Sites project identity or credentials into this repository.
- Do not add secrets or customer operational data to committed files.
- Keep documentation aligned with changes to routes, build steps, deployment, or product behavior.

## Automation architecture, IP and Canopy Forge

Before implementing automation workflows, social publishing, AI marketing, or third-party integrations, read [Automation Architecture & IP Standard](docs/standards/AUTOMATION_ARCHITECTURE_IP_STANDARD.md), the [automation engine ADR](docs/architecture/ADR-automation-engine.md), and the [social provider ADR](docs/architecture/ADR-social-provider-adapters.md). Update the [source provenance](docs/compliance/SOURCE_PROVENANCE_REGISTER.md) and [license register](docs/compliance/THIRD_PARTY_LICENSE_REGISTER.md) as needed. Run the [tenant isolation acceptance tests](docs/testing/TENANT_ISOLATION_ACCEPTANCE.md) before production changes. No unlicensed external workflow JSON/code, no mandatory Blotato dependency, and no n8n commercial embedding without licensing review. Canopy Forge app runtime belongs in its own repository, not this corporate website.
