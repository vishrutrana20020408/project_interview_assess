"use client";

import { useState, type FormEvent } from "react";

export default function ContactForm() {
  const [message, setMessage] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(
      "Contact delivery will be connected through the backend in a future update.",
    );
  }

  return (
    <form className="contact-form form-card" onSubmit={handleSubmit}>
      <div>
        <h2>Send us a note</h2>
        <p className="form-intro">Tell us a little about what you need and we’ll point you in the right direction.</p>
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="contact-name">Your name</label>
          <input id="contact-name" name="name" autoComplete="name" placeholder="Your name" required />
        </div>
        <div className="field">
          <label htmlFor="contact-email">Email address</label>
          <input id="contact-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
        </div>
      </div>
      <div className="field">
        <label htmlFor="contact-topic">What can we help with?</label>
        <select id="contact-topic" name="topic" defaultValue="" required>
          <option value="" disabled>Select a topic</option>
          <option value="candidate">I’m a candidate</option>
          <option value="team">I’m hiring for a team</option>
          <option value="other">Something else</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="contact-message">Your message</label>
        <textarea id="contact-message" name="message" placeholder="How can we help?" required />
      </div>
      {message && <p className="form-note" role="status">{message}</p>}
      <button className="button button-primary form-button" type="submit">Send message <span aria-hidden="true">↗</span></button>
    </form>
  );
}
