import { useEffect, useRef, useState } from 'react';
import { ArrowDownRight, ArrowLeft, ArrowRight, Leaf, MoveUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { shopLink } from '../lib/catalogue';
import { MarketImage } from './ProductCard';
import { playMarketMotion } from './SectionReveal';

export const slides = [
  {
    theme: 'harvest', label: 'The fresh market', category: 'vegetables',
    lead: 'Fresh food.', accent: 'Good mood.',
    description: 'From just-picked greens to everyday favorites, fill your basket with the good stuff.',
    photo: '1734772451376-0dd8003cb8f2', alt: 'Colorful market vegetables arranged in a wooden crate',
    caption: 'From the market',
  },
  {
    theme: 'citrus', label: 'Seasonal fruit', category: 'fruits',
    lead: 'A little more', accent: 'sunshine.',
    description: 'Bring something bright to the table with juicy citrus and sweet seasonal fruit.',
    photo: '1773739686762-140369959d7f', alt: 'Ripe oranges piled in a market basket',
    caption: 'Citrus season',
  },
  {
    theme: 'bakery', label: 'The bakery', category: 'bakery',
    lead: 'Good bread.', accent: 'Better days.',
    description: 'A crisp crust, a soft center, and a very good reason to make toast.',
    photo: '1767065888377-e5ffb4e39645', alt: 'Rustic sourdough loaf with a scored crust on a wooden board',
    caption: 'The sourdough loaf',
  },
];

export function moveSlide(index: number, direction: -1 | 1) {
  return (index + direction + slides.length) % slides.length;
}

export function Hero() {
  const [{ index, direction }, setSlide] = useState<{ index: number; direction: -1 | 0 | 1 }>({ index: 0, direction: 0 });
  const art = useRef<HTMLDivElement>(null);
  const slide = slides[index];
  const imageUrl = `https://images.unsplash.com/photo-${slide.photo}?auto=format&fit=crop&q=82`;

  useEffect(() => {
    if (direction && art.current) return playMarketMotion(art.current, `translateX(${direction * 11}px) scale(1.08)`, .3);
  }, [index, direction]);

  function changeSlide(step: -1 | 1, byPointer: boolean) {
    setSlide((current) => ({ index: moveSlide(current.index, step), direction: byPointer ? step : 0 }));
  }

  return (
    <section className={`hero hero-${slide.theme}`} aria-label="Featured market collections" aria-roledescription="carousel">
      <div className="hero-slide" key={slide.theme} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${slides.length}`}>
        <div className="hero-art">
          <div className="hero-media" ref={art}>
            <MarketImage src={`${imageUrl}&w=1100`} srcSet={`${imageUrl}&w=650 650w, ${imageUrl}&w=1100 1100w, ${imageUrl}&w=1400 1400w`}
              sizes="(max-width: 760px) calc(100vw - 32px), (max-width: 1376px) 60vw, 807px"
              alt={slide.alt} loading="eager" fetchPriority={index === 0 ? 'high' : 'auto'} />
          </div>
          <span className="art-caption"><MoveUpRight size={14} aria-hidden="true" />{slide.caption}</span>
        </div>
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow"><Leaf size={15} aria-hidden="true" />{slide.label}</p>
          <h1>{slide.lead}<br /><em>{slide.accent}</em></h1>
          <p className="hero-description">{slide.description}</p>
          <Link className="button hero-cta" to={shopLink(slide.category)}>Shop Now<ArrowDownRight size={20} aria-hidden="true" /></Link>
        </div>
      </div>
      <div className="hero-controls" aria-label="Change featured collection">
        <div className="hero-dots">
          {slides.map((item, dot) => (
            <button key={item.theme} type="button" aria-label={`Show ${item.label.toLowerCase()}`} aria-pressed={index === dot}
              onClick={(event) => {
                if (dot !== index) setSlide({ index: dot, direction: event.detail === 0 ? 0 : dot < index ? -1 : 1 });
              }}><span /></button>
          ))}
        </div>
        <div className="hero-arrows">
          <button type="button" aria-label="Previous slide" onClick={(event) => changeSlide(-1, event.detail > 0)}><ArrowLeft size={19} aria-hidden="true" /></button>
          <button type="button" aria-label="Next slide" onClick={(event) => changeSlide(1, event.detail > 0)}><ArrowRight size={19} aria-hidden="true" /></button>
        </div>
      </div>
      <span className="sr-only" aria-live="polite">{slide.label}, slide {index + 1} of {slides.length}</span>
    </section>
  );
}
