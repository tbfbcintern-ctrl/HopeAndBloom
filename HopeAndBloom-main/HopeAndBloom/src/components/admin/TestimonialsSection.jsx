import { useEffect, useRef } from 'react';

export function TestimonialsSection({
  testimonials,
  error,
  notice,
  editingTestimonialId,
  testimonialForm,
  setTestimonialForm,
  onSaveTestimonial,
  onEditTestimonial,
  onToggleTestimonialVisibility,
  onDeleteTestimonial,
  onCancelEdit
}) {
  const quoteInputRef = useRef(null);

  useEffect(() => {
    if (editingTestimonialId) {
      quoteInputRef.current?.focus();
    }
  }, [editingTestimonialId]);

  return (
    <section className="admin-panel admin-testimonials-panel" aria-label="Manage parent testimonials">
      <div className="admin-panel-heading">
        <div>
          <h2>Parent testimonials</h2>
          <p>{testimonials.filter((testimonial) => testimonial.active).length} published · {testimonials.length} total</p>
        </div>
        <span className="admin-readonly-label">LOCAL DEMO</span>
      </div>
      <p className="admin-testimonials-help">
        Add, edit, publish, or remove testimonials shown on the website. Only publish family quotes you have permission to share. Changes stay in this browser.
      </p>
      {error && <p className="admin-inquiry-error" role="alert">{error}</p>}
      {notice && <p className="admin-appointment-notice" role="status">{notice}</p>}

      <div className="admin-testimonial-manager">
        <div className="admin-testimonial-list">
          {testimonials.length === 0 && (
            <p className="admin-testimonial-empty">No testimonials yet. Add one using the form.</p>
          )}
          {testimonials.map((testimonial) => (
            <article
              className={`admin-testimonial-card${testimonial.active ? '' : ' is-hidden'}`}
              key={testimonial.id}
            >
              <div className="admin-testimonial-heading">
                <div>
                  <span className={`admin-program-state${testimonial.active ? ' is-published' : ''}`}>
                    {testimonial.active ? 'Published' : 'Hidden'}
                  </span>
                  <h3>{testimonial.author}</h3>
                </div>
                <div className="admin-program-actions">
                  <button className="admin-done-button" type="button" onClick={() => onEditTestimonial(testimonial)}>
                    Edit
                  </button>
                  <button
                    className="admin-delete-button"
                    type="button"
                    onClick={() => onToggleTestimonialVisibility(testimonial)}
                  >
                    {testimonial.active ? 'Hide' : 'Publish'}
                  </button>
                  <button className="admin-delete-button" type="button" onClick={() => onDeleteTestimonial(testimonial.id)}>
                    Remove
                  </button>
                </div>
              </div>
              <blockquote className="admin-testimonial-quote">{testimonial.quote}</blockquote>
            </article>
          ))}
        </div>

        <form className="admin-panel admin-testimonial-form" onSubmit={onSaveTestimonial}>
          <h3>{editingTestimonialId ? 'Edit testimonial' : 'Add a testimonial'}</h3>
          <p>Only share a family’s words with their explicit permission.</p>
          <div className="form-group">
            <label htmlFor="testimonial-quote">Testimonial</label>
            <textarea
              id="testimonial-quote"
              ref={quoteInputRef}
              required
              maxLength="1000"
              rows="6"
              value={testimonialForm.quote}
              onChange={(event) => setTestimonialForm({ ...testimonialForm, quote: event.target.value })}
              placeholder="Enter the approved testimonial."
            />
          </div>
          <div className="form-group">
            <label htmlFor="testimonial-author">Display name</label>
            <input
              id="testimonial-author"
              required
              maxLength="100"
              value={testimonialForm.author}
              onChange={(event) => setTestimonialForm({ ...testimonialForm, author: event.target.value })}
              placeholder="e.g. Hope & Bloom parent"
            />
          </div>
          <button className="btn admin-testimonial-submit" type="submit">
            <span>{editingTestimonialId ? 'Save changes' : 'Add and publish'}</span>
            <span className="btn-arrow" aria-hidden="true">→</span>
          </button>
          {editingTestimonialId && (
            <button className="admin-program-cancel" type="button" onClick={onCancelEdit}>
              Cancel edit
            </button>
          )}
        </form>
      </div>
    </section>
  );
}
