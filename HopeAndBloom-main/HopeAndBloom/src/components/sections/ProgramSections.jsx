import { useEffect, useState } from 'react';
import { DEFAULT_PROGRAMS, getPrograms, PROGRAMS_UPDATED_EVENT } from '../../data/programs.js';
import {
  getTestimonials,
  submitTestimonial,
  TESTIMONIALS_UPDATED_EVENT
} from '../../data/testimonials.js';
import { SectionHeading } from './SectionHeading.jsx';

const steps = [
  {
    number: '01',
    title: 'Free Consultation',
    description: 'Connect with our clinical director, tour our warm center, discuss your concerns, and ask all your questions.'
  },
  {
    number: '02',
    title: 'Observation & Assessment',
    description: 'We observe and play with your child to understand their unique strengths, favorite motivators, and areas for growth.'
  },
  {
    number: '03',
    title: 'Custom Care Plan',
    description: 'We collaboratively craft clear goals, schedule therapy hours that fit your family, and coordinate insurance details.'
  },
  {
    number: '04',
    title: 'Sessions Begin',
    description: "Therapy launches at your child's pace, filled with fun, positive encouragement, and regular progress reviews."
  }
];

const questions = [
  {
    question: 'Is ABA therapy right for my child?',
    answer: "ABA therapy is evidence-based and effective for children with Autism Spectrum Disorder (ASD), sensory integration challenges, and developmental delays. Our initial consultation gives you an honest, pressure-free evaluation of whether our approach matches your child's specific needs."
  },
  {
    question: 'How many hours per week will my child need?',
    answer: "Every child's program is personalized. Comprehensive programs may run 15–30 hours weekly, while focused programs (targeting specific skills like communication or social play) may require 8–12 hours. We always recommend schedules based on clinical necessity and your family's routine."
  },
  {
    question: 'Can parents observe or participate in sessions?',
    answer: 'Absolutely! Parent participation is a cornerstone of our success. We encourage observation and host regular hands-on parent coaching sessions so you feel empowered using positive reinforcement strategies at home.'
  },
  {
    question: 'Do you accept health insurance?',
    answer: 'Yes, we work with many major insurance providers and assist families with benefit verification and pre-authorization. During your consultation, we will review your coverage options and guide you step-by-step.'
  }
];

export function ServicesSection() {
  const [programs, setPrograms] = useState(DEFAULT_PROGRAMS);
  const [programError, setProgramError] = useState('');

  useEffect(() => {
    let active = true;
    const refreshPrograms = async () => {
      try {
        const savedPrograms = await getPrograms();
        if (active) {
          setPrograms(savedPrograms);
          setProgramError('');
        }
      } catch (error) {
        if (active) setProgramError(error.message);
      }
    };

    refreshPrograms();
    window.addEventListener(PROGRAMS_UPDATED_EVENT, refreshPrograms);
    const refreshInterval = window.setInterval(refreshPrograms, 30000);
    return () => {
      active = false;
      window.removeEventListener(PROGRAMS_UPDATED_EVENT, refreshPrograms);
      window.clearInterval(refreshInterval);
    };
  }, []);

  const publishedPrograms = programs.filter((program) => program.active);

  return (
    <section id="services">
      <div className="wrap">
        <SectionHeading badge="CORE PROGRAMS" title="Programs Matched to Every Need">
          Each child is unique. Our therapy programs are custom-tailored to your child's age, sensory profile, and developmental milestones.
        </SectionHeading>
        {programError && <p className="service-program-error" role="alert">{programError}</p>}
        <div className="services-grid">
          {publishedPrograms.map(({
            id,
            age,
            title,
            description,
            objectives,
            implementation,
            modules,
            assessmentFocus
          }) => (
            <article className="service-box" key={id}>
              <span className="service-pill">{age}</span>
              <h3>{title}</h3>
              <p>{description}</p>
              {objectives && (
                <div className="service-objectives">
                  <h4>Program objectives</h4>
                  <ul>
                    {objectives.map((objective) => <li key={objective}>{objective}</li>)}
                  </ul>
                </div>
              )}
              {implementation && (
                <p className="service-program-note"><strong>Implementation:</strong> {implementation}</p>
              )}
              {modules && (
                <div className="service-modules-wrap">
                  <table className="service-modules">
                    <thead>
                      <tr>
                        <th scope="col">Module</th>
                        <th scope="col">Sample activities</th>
                      </tr>
                    </thead>
                    <tbody>
                      {modules.map(({ name, activities }) => (
                        <tr key={name}>
                          <th scope="row">{name}</th>
                          <td>{activities}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {assessmentFocus && (
                <p className="service-program-note"><strong>Assessment focus:</strong> {assessmentFocus}</p>
              )}
              <a className="service-link" href="#contact">Learn more <span>→</span></a>
            </article>
          ))}
        </div>
        {!programError && publishedPrograms.length === 0 && (
          <p className="service-program-empty">Our programs are currently being updated. Please contact us to learn more.</p>
        )}
      </div>
    </section>
  );
}

export function RoadmapSection() {
  return (
    <section id="roadmap" className="steps-section">
      <div className="wrap">
        <SectionHeading badge="GETTING STARTED" title="What Your First Weeks Look Like">
          We believe in complete transparency and clarity. Here is our straightforward step-by-step path to starting therapy.
        </SectionHeading>
        <div className="steps-grid">
          {steps.map(({ number, title, description }) => (
            <article className="step-card" key={number}>
              <div className="step-number">{number}</div>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function TestimonialsSection() {
  const [testimonials, setTestimonials] = useState([]);
  const [testimonialError, setTestimonialError] = useState('');
  const [activeTestimonialIndex, setActiveTestimonialIndex] = useState(0);
  const [isCarouselHovered, setIsCarouselHovered] = useState(false);
  const [isCarouselFocused, setIsCarouselFocused] = useState(false);
  const [submissionForm, setSubmissionForm] = useState({ author: '', quote: '', consent: false });
  const [submissionError, setSubmissionError] = useState('');
  const [submissionNotice, setSubmissionNotice] = useState('');

  useEffect(() => {
    let active = true;
    const refreshTestimonials = async () => {
      try {
        const savedTestimonials = await getTestimonials();
        if (active) {
          setTestimonials(savedTestimonials);
          setTestimonialError('');
        }
      } catch (error) {
        if (active) setTestimonialError(error.message);
      }
    };

    refreshTestimonials();
    window.addEventListener(TESTIMONIALS_UPDATED_EVENT, refreshTestimonials);
    const refreshInterval = window.setInterval(refreshTestimonials, 30000);
    return () => {
      active = false;
      window.removeEventListener(TESTIMONIALS_UPDATED_EVENT, refreshTestimonials);
      window.clearInterval(refreshInterval);
    };
  }, []);

  const publishedTestimonials = testimonials.filter((testimonial) => testimonial.active);
  const currentTestimonialIndex = Math.min(
    activeTestimonialIndex,
    Math.max(0, publishedTestimonials.length - 1)
  );
  const isCarouselPaused = isCarouselHovered || isCarouselFocused;

  useEffect(() => {
    setActiveTestimonialIndex((index) => (
      Math.max(0, Math.min(index, publishedTestimonials.length - 1))
    ));
  }, [publishedTestimonials.length]);

  useEffect(() => {
    if (publishedTestimonials.length < 2 || isCarouselPaused) {
      return undefined;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      setActiveTestimonialIndex((index) => (index + 1) % publishedTestimonials.length);
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [publishedTestimonials.length, isCarouselPaused]);

  const showTestimonial = (index) => {
    setActiveTestimonialIndex(
      (index + publishedTestimonials.length) % publishedTestimonials.length
    );
  };

  const submitFamilyTestimonial = async (event) => {
    event.preventDefault();
    try {
      await submitTestimonial(submissionForm);
      setSubmissionForm({ author: '', quote: '', consent: false });
      setSubmissionError('');
      setSubmissionNotice(
        'Thank you for sharing your story. It has been sent to Hope & Bloom for review.'
      );
    } catch (error) {
      setSubmissionNotice('');
      setSubmissionError(error.message);
    }
  };

  return (
    <section id="testimonials" className="testimonials-section" aria-labelledby="testimonials-title">
      <div className="wrap">
        <SectionHeading badge="FAMILY STORIES" title="Parent Testimonials" id="testimonials-title">
          Read family stories and share your own experience with Hope &amp; Bloom.
        </SectionHeading>
        {testimonialError && <p className="service-program-error" role="alert">{testimonialError}</p>}
        <div className="testimonials-layout">
          <div className="testimonials-stories-panel">
            <div className="testimonials-panel-heading">
              <span className="testimonials-panel-icon" aria-hidden="true">“</span>
              <div>
                <h3>Stories from our families</h3>
                <p>Every family’s journey is unique.</p>
              </div>
            </div>
            {publishedTestimonials.length > 0 ? (
              <div
                className="testimonials-carousel"
                role="region"
                aria-roledescription="carousel"
                aria-label="Parent testimonials"
                onMouseEnter={() => setIsCarouselHovered(true)}
                onMouseLeave={() => setIsCarouselHovered(false)}
                onFocusCapture={() => setIsCarouselFocused(true)}
                onBlurCapture={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) {
                    setIsCarouselFocused(false);
                  }
                }}
                onTouchStart={() => setIsCarouselHovered(true)}
                onTouchEnd={() => setIsCarouselHovered(false)}
              >
                <article
                  className="testimonial-card testimonials-carousel-slide"
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${currentTestimonialIndex + 1} of ${publishedTestimonials.length}`}
                  aria-live={isCarouselPaused ? 'polite' : 'off'}
                >
                  <span className="testimonial-quote-mark" aria-hidden="true">“</span>
                  <blockquote>{publishedTestimonials[currentTestimonialIndex].quote}</blockquote>
                  <p className="testimonial-author">{publishedTestimonials[currentTestimonialIndex].author}</p>
                </article>
                {publishedTestimonials.length > 1 && (
                  <div className="testimonials-carousel-controls">
                    <button
                      className="testimonials-carousel-arrow"
                      type="button"
                      aria-label="Previous testimonial"
                      onClick={() => showTestimonial(currentTestimonialIndex - 1)}
                    >
                      ‹
                    </button>
                    <div className="testimonials-carousel-dots" aria-label="Choose a testimonial">
                      {publishedTestimonials.map((testimonial, index) => (
                        <button
                          key={testimonial.id}
                          className={`testimonials-carousel-dot${index === currentTestimonialIndex ? ' is-active' : ''}`}
                          type="button"
                          aria-label={`Show testimonial ${index + 1}`}
                          aria-pressed={index === currentTestimonialIndex}
                          onClick={() => showTestimonial(index)}
                        />
                      ))}
                    </div>
                    <button
                      className="testimonials-carousel-arrow"
                      type="button"
                      aria-label="Next testimonial"
                      onClick={() => showTestimonial(currentTestimonialIndex + 1)}
                    >
                      ›
                    </button>
                  </div>
                )}
              </div>
            ) : !testimonialError ? (
              <p className="testimonials-empty">Family stories will appear here after they have been reviewed.</p>
            ) : null}
          </div>

          <div className="testimonial-submit-panel">
            <div className="testimonials-panel-heading">
              <span className="testimonials-panel-icon testimonial-submit-icon" aria-hidden="true">✎</span>
              <div>
                <h3>Share your story</h3>
                <p>Your words may encourage another family.</p>
              </div>
            </div>
            <form className="testimonial-submission-form" onSubmit={submitFamilyTestimonial}>
              <label htmlFor="family-testimonial-author">Name to display</label>
              <input
                id="family-testimonial-author"
                type="text"
                autoComplete="name"
                maxLength="100"
                required
                value={submissionForm.author}
                onChange={(event) => setSubmissionForm({ ...submissionForm, author: event.target.value })}
                placeholder="e.g. A Hope & Bloom parent"
              />
              <label htmlFor="family-testimonial-quote">Your testimonial</label>
              <textarea
                id="family-testimonial-quote"
                rows="5"
                maxLength="1000"
                required
                value={submissionForm.quote}
                onChange={(event) => setSubmissionForm({ ...submissionForm, quote: event.target.value })}
                placeholder="Tell us about your experience..."
              />
              <label className="testimonial-consent">
                <input
                  type="checkbox"
                  required
                  checked={submissionForm.consent}
                  onChange={(event) => setSubmissionForm({ ...submissionForm, consent: event.target.checked })}
                />
                <span>I give permission for this testimonial to be published if approved. I have not included private or medical information.</span>
              </label>
              {submissionError && <p className="testimonial-form-message is-error" role="alert">{submissionError}</p>}
              {submissionNotice && <p className="testimonial-form-message" role="status">{submissionNotice}</p>}
              <button className="btn testimonial-submit-button" type="submit">
                <span>Send for review</span>
                <span aria-hidden="true">→</span>
              </button>
              <p className="testimonial-preview-note">
                Your testimonial will be reviewed before it can appear on the website. Please do not include private or medical information.
              </p>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}

export function FaqSection() {
  return (
    <section id="faq">
      <div className="wrap">
        <SectionHeading badge="COMMON QUESTIONS" title="Questions Parents Ask">
          Finding the right support for your child is a big step. Here are answers to what families ask most.
        </SectionHeading>
        <div className="faq-wrap">
          {questions.map(({ question, answer }, index) => (
            <details className="faq-item" open={index === 0} key={question}>
              <summary className="faq-q">
                <span>{question}</span>
                <span className="faq-icon">+</span>
              </summary>
              <div className="faq-answer">{answer}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
