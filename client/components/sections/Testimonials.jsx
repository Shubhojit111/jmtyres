/* The original two public Google reviews auto-scroll inside the original testimonial area.
 * Duplicates are decorative; the track pauses on hover/focus for accessibility. */
"use client";
import { ArrowUpRight } from "lucide-react";
import Stars from "@/components/ui/Stars";
import SectionTag from "@/components/ui/SectionTag";
import { useBusiness } from "@/components/store/BusinessProvider";
import { reviews } from "@/lib/data/reviews";

function ReviewCard({ review }) {
  return (
    <article className="review-card">
      <span aria-hidden="true" className="review-quote-mark">
        “
      </span>
      <p>“{review.quote}”</p>
      <div className="review-person">
        <span aria-hidden="true" className="review-avatar">
          {review.initials}
        </span>
        <span>
          <strong>{review.author}</strong>
          <small>{review.context}</small>
        </span>
        <Stars />
      </div>
    </article>
  );
}

export default function Testimonials({ selectedIds, items } = {}) {
  const business = useBusiness();
  const source = Array.isArray(items) && items.length ? items : reviews;
  const visibleReviews = source.filter((review) => {
    if (review.visible === false) return false;
    if (Array.isArray(items) && items.length) return true;
    return Array.isArray(selectedIds) ? selectedIds.includes(review.id) : true;
  });
  if (!visibleReviews.length) return null;
  return (
    <section className="reviews-section" id="reviews">
      <div className="reviews-intro">
        <SectionTag>Testimonials</SectionTag>
        <h2>
          Trusted by <br />
          drivers across <br />
          Mumbai.
        </h2>
        <a href={business.mapHref} rel="noopener noreferrer" target="_blank">
          See latest Google reviews{" "}
          <ArrowUpRight aria-hidden="true" size={15} />
        </a>
        <small className="reviews-snapshot">
          Snapshot: {business.rating} / 5 · {business.reviewCount} reviews ·{" "}
          {business.verifiedAt}
        </small>
      </div>
      <div
        aria-label="Customer review excerpts"
        className="reviews-viewport"
        role="group"
      >
        <div className="reviews-track flex h-full w-max">
          <div className="reviews-set flex h-full flex-none gap-5 pr-5">
            {visibleReviews.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>
          <div
            aria-hidden="true"
            className="reviews-set flex h-full flex-none gap-5 pr-5"
          >
            {visibleReviews.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
