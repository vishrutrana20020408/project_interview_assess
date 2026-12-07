"use client";

import ContactForm from "../../components/contact-form";

export default function ContactPage() {
  return (
    <main className="page-shell">
      <section className="page-hero" data-nav-theme="transparent">
        <div className="container">
          <p className="eyebrow"><span className="eyebrow-dot" /> WE’RE HERE TO HELP</p>
          <h1>Let’s start a <span>conversation.</span></h1>
          <p>Questions, ideas, or just want to say hello? We’d love to hear what’s on your mind.</p>
        </div>
      </section>

      <section className="section" data-nav-theme="paper">
        <div className="container contact-layout">
          <div className="contact-details">
            <h2>Good things start with a hello.</h2>
            <p>Whether you’re a candidate, hiring for a team, or exploring what’s possible, reach out and tell us what you’re looking for.</p>
            <div className="contact-detail">
              <span className="contact-detail-icon" aria-hidden="true">✉</span>
              <span><strong>Contact form</strong><span>Message delivery will be enabled when a backend is connected.</span></span>
            </div>
            <div className="contact-detail">
              <span className="contact-detail-icon" aria-hidden="true">◷</span>
              <span><strong>We value your time</strong><span>We aim to make every conversation useful.</span></span>
            </div>
          </div>
          <ContactForm />
        </div>
      </section>
    </main>
  );
}
