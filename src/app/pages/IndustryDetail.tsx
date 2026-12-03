import Contact from "../components/Contact";
import { industries } from "../../content/industries";
import { useSite } from "../../content/context";
import { publishedProjects, projectUrl } from "../../content/model";
export default function IndustryDetail({ slug }: { slug: string }) {
  const { content } = useSite();
  const item = industries.find(industry => industry.slug === slug);
  if (!item) return null;
  const project = "project" in item ? publishedProjects(content).find(p => p.slug === item.project) : undefined;
  return <><section className="page-intro" id="top"><div className="container"><p className="eyebrow">{item.name}</p><h1>{item.headline}</h1><p>{item.description}</p><a className="button" href="/business-assessment/">Start your free assessment →</a></div></section>
  <section className="light-section section"><div className="container">
    <article className="service-detail"><span className="detail-number">01</span><div><h2>Sound familiar?</h2><p className="detail-subtitle">{item.audience}</p></div><div className="detail-body"><ul>{item.challenges.map(challenge => <li key={challenge}>{challenge}</li>)}</ul></div></article>
    <article className="service-detail"><span className="detail-number">02</span><div><h2>How we can help</h2></div><div className="detail-body">{item.solutions.map(solution => <div key={solution.slug} style={{marginBottom:"24px"}}><h3>{solution.title}</h3><p>{solution.text}</p><a className="text-link" href={`/services/${solution.slug}/`}>Explore this service →</a></div>)}</div></article>
    <article className="service-detail"><span className="detail-number">03</span><div><h2>Picture this</h2><p className="detail-subtitle">An illustrative workflow</p></div><div className="detail-body"><p>{item.example}</p>{project && <><h3>From our portfolio: {project.title}</h3><p>{project.summary}</p><a className="text-link" href={projectUrl(project)}>See the project →</a></>}</div></article>
    <div className="service-note"><p>Based in Monroe, Wisconsin. Serving Southern Wisconsin and Northern Illinois. Let's identify a useful first step for your business.</p><a className="text-link" href="/business-assessment/">Get your free business assessment →</a></div><a className="text-link" href="/industries/">Explore other industries →</a>
  </div></section><Contact /></>;
}
