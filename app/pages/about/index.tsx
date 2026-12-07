"use client";

import { Link } from "react-router-dom";

export default function AboutPage() {
  return (
    <main className="page-shell">
      <section className="page-hero" data-nav-theme="transparent">
        <div className="container">
          <p className="eyebrow"><span className="eyebrow-dot" /> ABOUT ASSESSLY</p>
          <h1>Better interviews begin with <span>better questions.</span></h1>
          <p>We believe the best hiring conversations make space for people to show more than what fits on a page.</p>
        </div>
      </section>

      <section className="section" data-nav-theme="paper">
        <div className="container">
          <div className="about-grid">
            <div>
              <p className="eyebrow">WHY WE’RE HERE</p>
              <h2>Give good people a better way to be seen.</h2>
            </div>
            <div className="about-copy">
              <p>Hiring is full of potential, but the process can make it hard to see. Candidates deserve a fair chance to show how they think. Teams deserve a clearer way to understand what someone can bring.</p>
              <p>Assessly is designed to make that exchange more thoughtful: clear expectations, relevant assessments, and room for real human perspective.</p>
              <p>We’re building the foundation for a more useful, welcoming interview experience — one conversation at a time.</p>
            </div>
          </div>

          <div className="values-grid">
            <article className="value-card">
              <span aria-hidden="true">✳</span>
              <h3>People before process</h3>
              <p>Keep the experience respectful, clear, and welcoming at every step.</p>
            </article>
            <article className="value-card">
              <span aria-hidden="true">⌁</span>
              <h3>Skills over guesswork</h3>
              <p>Make room for practical strengths and thoughtful problem solving.</p>
            </article>
            <article className="value-card">
              <span aria-hidden="true">↗</span>
              <h3>Progress with purpose</h3>
              <p>Help candidates and teams understand what comes next.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="section final-cta" data-nav-theme="white">
        <div className="container final-cta-panel">
          <div>
            <p className="eyebrow">LET’S MAKE IT BETTER</p>
            <h2>Bring a little more humanity to hiring.</h2>
          </div>
          <Link className="button button-primary" to="/contact">Talk to us <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
    </main>
  );
}
