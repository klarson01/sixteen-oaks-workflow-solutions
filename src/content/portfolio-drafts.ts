import type { Project, SiteContent } from "./model";
type DraftTemplate = Omit<Project, "id" | "status" | "order" | "cover" | "gallery">;
export const websiteDraftTemplates: readonly DraftTemplate[] = [
  {
    "slug": "larson-home-team",
    "title": "The Larson Home Team",
    "tagline": "A real estate website designed to start useful client conversations.",
    "summary": "A responsive real estate website with buyer and seller resources, property inquiries and an editable homepage.",
    "business": "Real estate team",
    "location": "Southern Wisconsin",
    "category": "Custom real estate website",
    "website": "https://thelarsonhometeam.com/",
    "needTitle": "Make it easier for buyers and sellers to take the next step.",
    "need": "The team needed a website that did more than present contact information. Buyers and sellers needed clear pathways to request help, learn about the process and share their property goals.",
    "buildTitle": "Build a website around the client journey.",
    "build": "The project combines an editable homepage, community information, buyer readiness and property matching questionnaires, home evaluation inquiries, seller net proceeds resources and a mortgage payment calculator.",
    "experienceTitle": "Give visitors useful tools before the first conversation.",
    "experience": "A visitor can explore the site, work through a buyer or seller resource and request a conversation. The team can update homepage content and seasonal messaging through its own admin tools.",
    "delivered": [
      "Responsive website design",
      "Buyer and seller inquiry workflows",
      "Mortgage payment calculator",
      "Home evaluation and seller resources",
      "Editable homepage content",
      "Seasonal campaign capabilities"
    ]
  },
  {
    "slug": "heidi-larson-real-estate",
    "title": "Heidi Larson — Real Estate",
    "tagline": "A personal real estate website with its own brand and client experience.",
    "summary": "An individually branded agent website with buyer and seller resources, home evaluation intake and editable homepage content.",
    "business": "Real estate agent",
    "location": "Southern Wisconsin",
    "category": "Custom real estate website",
    "website": "",
    "needTitle": "Create a distinct online presence.",
    "need": "The website needed to reflect the agent's individual style while providing straightforward ways for prospective clients to learn about services and get in touch.",
    "buildTitle": "Combine personal branding with practical tools.",
    "build": "The project uses a distinct visual theme, agent photography, buyer and seller pages, home evaluation intake and an admin experience for editing homepage content and scheduling themes.",
    "experienceTitle": "Make the next step easy.",
    "experience": "Visitors can learn about the agent and submit a home evaluation inquiry. The owner can manage content without rebuilding the website for routine updates.",
    "delivered": [
      "Individual brand and visual design",
      "Responsive buyer and seller pages",
      "Home evaluation form",
      "Editable photos and homepage copy",
      "Seasonal homepage themes",
      "Independent site configuration"
    ]
  }
];
export function prepareWebsiteDrafts(content: SiteContent): Project[] {
  const occupied = new Set(content.projects.map(p => p.slug));
  const names = new Set(content.projects.map(p => p.title.trim().toLowerCase()));
  let order = Math.max(0, ...content.projects.map(p => p.order));
  return websiteDraftTemplates.filter(t => !occupied.has(t.slug) && !names.has(t.title.toLowerCase()) && !content.projects.some(p => p.id === "case-" + t.slug)).slice(0, Math.max(0, 100 - content.projects.length)).map(t => ({
    ...t, delivered: [...t.delivered], id: "case-" + t.slug, status: "draft", order: order = Math.min(9999, order + 1),
    cover: {src: "", alt: "", caption: "", width: 1, height: 1}, gallery: [],
  }));
}
export const raysStory = {
  needTitle: "Make the next step clear for new and existing customers.",
  need: "A local mobile repair and fleet service business needed a clear online home that explains its services, helps customers request assistance and distinguishes new service requests from existing customer access.",
  buildTitle: "Build around the repair and fleet workflow.",
  build: "A custom responsive website uses Ray’s green and gold branding and includes repair services, fleet service, careers and contact pages. Service request paths distinguish new customer inquiries from access to the existing customer portal. The site also supports job applicant intake.",
  experienceTitle: "Connect customers to the appropriate next step.",
  experience: "New customers can submit service information, existing customers can follow the portal path, and applicants can use the careers form. These are practical capabilities, not measured claims about revenue, response times or conversion rates.",
  delivered: ["Business discovery and content planning","Custom responsive website","Service and fleet pages","New and existing customer service paths","Careers and inquiry forms","Launch and domain setup"]
};
