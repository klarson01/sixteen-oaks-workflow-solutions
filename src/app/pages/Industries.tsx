import Contact from "../components/Contact";
import { industries } from "../../content/industries";
export function IndustryCards() {
  return <div className="service-faq-grid">{industries.map(item => <article className="service-faq-item" key={item.slug}><h3><a href={`/industries/${item.slug}/`}>{item.name}</a></h3><p>{item.headline}</p><p>{item.audience}</p><a className="text-link" href={`/industries/${item.slug}/`}>Explore solutions →</a></article>)}</div>;
}
export default function Industries() {
  return <><section className="page-intro" id="top"><div className="container"><p className="eyebrow">Industries we serve</p><h1>Different businesses. <em>Practical solutions.</em></h1><p>Technology should fit the way your business works. Explore examples of how we help small businesses across Southern Wisconsin and Northern Illinois.</p></div></section><section className="light-section section"><div className="container"><IndustryCards /><div className="service-note"><p>Don't see your industry? We work across industries and start with your actual needs.</p><a className="text-link" href="/business-assessment/">Start your free assessment →</a></div><a className="text-link" href="/services/">Explore all services →</a></div></section><Contact /></>;
}
