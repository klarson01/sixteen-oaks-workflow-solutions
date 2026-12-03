import Contact from "../components/Contact";
import { serviceCatalog } from "../../content/services";
export default function ServiceDetail({ slug }: { slug: string }) {
  const service = serviceCatalog.find(item => item.slug === slug);
  if (!service) return null;
  return <>
    <section className="page-intro" id="top"><div className="container">
      <p className="eyebrow">Sixteen Oaks services</p><h1>{service.name}</h1><p>{service.subtitle}</p>
      <a className="text-link" href="/services/">Explore all services →</a>
    </div></section>
    <section className="light-section section"><div className="container">
      <article className="service-detail"><span className="detail-number">01</span><div><h2>How we help</h2></div><div className="detail-body"><p>{service.description}</p><ul>{service.items.map(item => <li key={item}>{item}</li>)}</ul><p className="detail-example"><strong>Picture this</strong>{service.example}</p></div></article>
      <article className="service-detail"><span className="detail-number">02</span><div><h2>Built around your business</h2></div><div className="detail-body"><p>Based in Monroe, Wisconsin, we work with small businesses across Southern Wisconsin and Northern Illinois. We start with your needs, agree on a practical scope, and discuss implementation and ongoing support before work begins.</p><a className="text-link" href="/work/">See our work →</a></div></article>
      <div className="service-note"><p>Not sure what your business needs? Start with a free assessment.</p><a className="text-link" href="/business-assessment/">Start my free assessment →</a></div>
      <div className="service-faq-grid">{serviceCatalog.filter(item => item.slug !== slug).map(item => <article className="service-faq-item" key={item.slug}><h3><a href={`/services/${item.slug}/`}>{item.name}</a></h3><p>{item.subtitle}</p></article>)}</div>
    </div></section><Contact />
  </>;
}
