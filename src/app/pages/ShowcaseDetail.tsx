import Contact from "../components/Contact";
import { showcases } from "../../content/showcases";
import { serviceCatalog } from "../../content/services";
export default function ShowcaseDetail({slug}: {slug: string}) {
  const item = showcases.find(s => s.slug === slug);
  if (!item) return null;
  return <>
    <section className="page-intro" id="top"><div className="container">
      <a className="text-link" href="/work/">← All work</a>
      <p className="eyebrow">Sixteen Oaks product engineering · {item.status}</p>
      <h1>{item.name}</h1><p>{item.summary}</p>
      <a className="button" href={item.href}>Explore product information →</a>
    </div></section>
    <article className="light-section section case-study"><div className="container">
      <div className="case-heading"><div><p className="eyebrow">{item.category}</p><h2>Built around a business need.</h2></div></div>
      <div className="case-story">
        {[{label:"01 / THE NEED",title:"The challenge",text:item.need},{label:"02 / OUR WORK",title:"The approach",text:item.build},{label:"03 / THE EXPERIENCE",title:"The practical value",text:item.experience}].map(section => <section key={section.label}><p className="case-index">{section.label}</p><h3>{section.title}</h3><p>{section.text}</p></section>)}
      </div>
      <div className="case-delivered"><h3>{item.status === "Available" ? "Capabilities" : "Development focus"}</h3><ul>{item.features.map(feature => <li key={feature}>{feature}</li>)}</ul></div>
      <div className="service-note"><h3>Relevant Sixteen Oaks services</h3><ul>{item.services.map(slug => <li key={slug}><a className="text-link" href={`/services/${slug}/`}>{serviceCatalog.find(s => s.slug === slug)?.name ?? slug} →</a></li>)}</ul><p>Need a solution built around your own business? Start with our free assessment.</p><a className="button" href="/business-assessment/">Start my free assessment →</a></div>
    </div></article><Contact />
  </>;
}
