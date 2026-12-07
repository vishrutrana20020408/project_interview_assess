"use client";

import { Link } from "react-router-dom";

export default function Home() {
  return (
    <main>
      <section className="hero-section" data-nav-theme="transparent">
        <div className="hero-glow" aria-hidden="true" />
        <div className="container hero-layout">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-dot" /> A better way to meet your next opportunity</p>
            <h1>Make every interview <span>count.</span></h1>
            <p className="hero-description">
              A thoughtful space for people to show what they can do — and for
              teams to discover the right people with confidence.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" to="/register">
                Get started <span aria-hidden="true">↗</span>
              </Link>
              <Link className="text-link" to="/about">
                See how it works <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="hero-proof">
              <div className="avatar-stack" aria-hidden="true">
                <span>J</span><span>M</span><span>A</span><span>+</span>
              </div>
              <p><strong>Built around people.</strong><br />Designed for better conversations.</p>
            </div>
          </div>

          <div className="hero-visual" aria-label="Illustration of an interview assessment dashboard">
            <div className="orbit orbit-one" aria-hidden="true" />
            <div className="orbit orbit-two" aria-hidden="true" />
            <div className="visual-spark spark-one" aria-hidden="true">✦</div>
            <div className="visual-spark spark-two" aria-hidden="true">✳</div>
            <div className="assessment-card">
              <div className="assessment-card-top">
                <span className="card-kicker">CANDIDATE SNAPSHOT</span>
                <span className="status-pill"><span /> In progress</span>
              </div>
              <div className="profile-row">
                <div className="profile-avatar">AM</div>
                <div>
                  <strong>Alex Morgan</strong>
                  <span>Product Designer</span>
                </div>
                <span className="more-dots" aria-hidden="true">•••</span>
              </div>
              <div className="score-panel">
                <div className="score-copy">
                  <span>Assessment score</span>
                  <strong>86<span>/100</span></strong>
                </div>
                <div className="score-ring"><span>86%</span></div>
              </div>
              <div className="skill-list">
                <div><span>Problem solving</span><span className="skill-track"><i style={{ width: "88%" }} /></span><b>88</b></div>
                <div><span>Communication</span><span className="skill-track"><i style={{ width: "76%" }} /></span><b>76</b></div>
                <div><span>Role expertise</span><span className="skill-track"><i style={{ width: "94%" }} /></span><b>94</b></div>
              </div>
              <div className="card-note"><span>✦</span> A real look at potential, not just a resume.</div>
            </div>
            <div className="floating-note note-top"><span className="note-icon note-lilac">✳</span><span><b>Thoughtful by design</b><small>Every voice gets room</small></span></div>
            <div className="floating-note note-bottom"><span className="note-icon note-green">✓</span><span><b>Clear next steps</b><small>Less guesswork, more progress</small></span></div>
          </div>
        </div>
        <div className="hero-bottom container">
          <span>MADE FOR THE MOMENT THAT MATTERS</span>
          <div className="trust-items"><span>✦ Human-first</span><span>↗ Skills-focused</span><span>◎ Built for growth</span></div>
        </div>
      </section>

      <section className="section section-intro" data-nav-theme="paper">
        <div className="container intro-layout">
          <div className="section-heading">
            <p className="eyebrow">THE HUMAN SIDE OF HIRING</p>
            <h2>Good interviews don’t feel like a test.</h2>
          </div>
          <div className="intro-copy">
            <p>They feel like a conversation where people can do their best work. We make it easier to create that kind of experience — with clear expectations, useful assessments, and a process that respects everyone’s time.</p>
            <Link className="text-link" to="/about">Get to know us <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </section>

      <section className="section features-section" data-nav-theme="paper">
        <div className="container">
          <div className="section-heading section-heading-centered">
            <p className="eyebrow">A MORE CONSIDERED PROCESS</p>
            <h2>From first hello to<br /><span>clear next steps.</span></h2>
            <p>Everything you need to make the process feel fair, focused, and human.</p>
          </div>
          <div className="feature-grid">
            <article className="feature-card feature-lilac">
              <span className="feature-number">01</span>
              <div className="feature-icon">✳</div>
              <h3>Show the real work</h3>
              <p>Role-relevant assessments give candidates a meaningful way to demonstrate how they think and solve problems.</p>
              <span className="feature-decoration decoration-orbit" aria-hidden="true" />
            </article>
            <article className="feature-card feature-green">
              <span className="feature-number">02</span>
              <div className="feature-icon">⌁</div>
              <h3>Keep it intentional</h3>
              <p>Bring structure and shared expectations to every conversation, so people can focus on what matters.</p>
              <span className="feature-decoration decoration-lines" aria-hidden="true" />
            </article>
            <article className="feature-card feature-peach">
              <span className="feature-number">03</span>
              <div className="feature-icon">↗</div>
              <h3>Move forward together</h3>
              <p>Turn useful feedback into a clearer next step for candidates and hiring teams alike.</p>
              <span className="feature-decoration decoration-sun" aria-hidden="true" />
            </article>
          </div>
        </div>
      </section>

      <section className="journey-section" data-nav-theme="dark">
        <div className="container journey-layout">
          <div className="journey-copy">
            <p className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</p>
            <h2>Talent is more than a first impression.</h2>
            <p>Whether you’re building a team or looking for your next role, make space for the skills, ideas, and perspective that don’t fit on a page.</p>
            <Link className="button button-light" to="/register">Find your place <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="journey-art" aria-hidden="true">
            <div className="journey-disc disc-one" />
            <div className="journey-disc disc-two" />
            <div className="journey-disc disc-three" />
            <div className="journey-star">✳</div>
            <span className="journey-caption">A little more human.<br />A lot more possibility.</span>
          </div>
        </div>
      </section>

      <section className="section final-cta" data-nav-theme="white">
        <div className="container final-cta-panel">
          <div>
            <p className="eyebrow">READY WHEN YOU ARE</p>
            <h2>Make room for what makes you, you.</h2>
          </div>
          <Link className="button button-primary" to="/register">Create your account <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
    </main>
  );
}
