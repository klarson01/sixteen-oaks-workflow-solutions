import type { CSSProperties } from "react";
import { serviceCatalog } from "../../content/services";
import Contact from "../components/Contact";
import { serviceFaqs } from "../../content/faq";

export default function Services() {
  return (
    <>
      <section className="page-intro" id="top">
        <div className="container">
          <p
            className="eyebrow"
            data-hero=""
            style={{ "--order": "0" } as CSSProperties}
          >
            What we do
          </p>
          <h1 data-hero="" style={{ "--order": "1" } as CSSProperties}>
            Big business technology.
            <br />
            <em>Small business practicality.</em>
          </h1>
          <p data-hero="" style={{ "--order": "2" } as CSSProperties}>
            A stronger online presence. Less repetitive work. Systems that fit
            the way you do business. Start where it will make the most
            difference.
          </p>
        </div>
      </section>
      <section className="light-section section" aria-label="Our services">
        <div className="container">
          <div id="service-catalog" className="service-faq-grid">
            {serviceCatalog.map(service => <article className="service-faq-item" key={service.slug}>
              <h2><a href={`/services/${service.slug}/`}>{service.name}</a></h2>
              <p>{service.subtitle}</p>
              <a className="text-link" href={`/services/${service.slug}/`}>Explore service →</a>
            </article>)}
          </div>
          {serviceCatalog.map((service, index) => <article className="service-detail" id={service.anchor} key={service.slug}>
            <span className="detail-number">{String(index + 1).padStart(2, "0")}</span>
            <div><h2>{service.name}</h2><p className="detail-subtitle">{service.subtitle}</p></div>
            <div className="detail-body"><p>{service.description}</p><ul>{service.items.map(item => <li key={item}>{item}</li>)}</ul><p className="detail-example"><strong>Picture this</strong>{service.example}</p><a className="text-link" href={`/services/${service.slug}/`}>Learn more →</a></div>
          </article>)}
          <section className="service-note"><p>Not sure where to start? Take our free Business Technology Assessment.</p><a className="text-link" href="/business-assessment/">Start your free assessment →</a></section>
          <div className="service-note" data-reveal="">
            <p>
              You don’t need to have the solution figured out. Bring us the part
              of your day you’d like to make easier.
            </p>
            <a className="text-link" href="/approach/">
              See our approach
              <svg className="arrow" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 12h15m-6-6 6 6-6 6"></path>
              </svg>
            </a>
          </div>
          <section
            className="service-faq"
            id="common-questions" aria-labelledby="service-faq-title"
          >
            <div className="service-faq-heading" data-reveal="">
              <div>
                <p className="eyebrow">Common questions</p>
                <h2 id="service-faq-title">
                  A few helpful
                  <br />
                  <em>answers.</em>
                </h2>
              </div>
              <p>
                You don’t need to arrive with a technical plan. Start with what
                you want to make clearer, easier, or more useful.
              </p>
            </div>
            <div className="service-faq-grid">
              {serviceFaqs.map((item) => (
                <article
                  className="service-faq-item"
                  data-reveal=""
                  key={item.question}
                >
                  <h3>{item.question}</h3>
                  <p>{item.answer}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
      </section>
      <Contact />
    </>
  );
}
