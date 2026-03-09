'use client';

import { useState, useRef, useEffect, useMemo } from 'react';

interface Review {
  reviewer_name?: string;
  rating?: number;
  comment?: string;
}

interface Product {
  name: string;
  brand: string;
  imageUrl?: string;
  price?: number;
  averageRating?: number;
  reviewCount?: number;
  subcategory?: string;
  isBestseller?: boolean;
  description?: string;
  reviews?: Review[];
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  products?: Product[] | null;
}

const SUGGESTIONS = [
  { title: 'Build my skincare routine',  desc: 'Personalized steps for your skin type and concerns', icon: '🧴' },
  { title: 'Find the best foundation',   desc: 'Match your undertone and coverage preference',       icon: '💄' },
  { title: 'Explore clean beauty',       desc: 'Natural, vegan & cruelty-free alternatives',         icon: '🌿' },
  { title: 'Shop bestsellers',           desc: 'Top-rated picks loved by thousands',                 icon: '✨' },
];

/* ── Pool of query suggestions shown while typing ── */
const QUERY_POOL = [
  "Best moisturizer for dry skin",
  "Best moisturizer for oily skin",
  "Best moisturizer for combination skin",
  "How to remove dark circles under eyes",
  "Best sunscreen for oily skin",
  "Best sunscreen for sensitive skin",
  "How to get glowing skin naturally",
  "Best foundation for dark skin",
  "Best foundation for fair skin",
  "Best budget skincare routine",
  "How to build a skincare routine from scratch",
  "What is retinol and should I use it",
  "What does niacinamide do for skin",
  "How to fade dark spots and hyperpigmentation",
  "Best products for acne-prone skin",
  "How to layer skincare products correctly",
  "What is hyaluronic acid good for",
  "Best clean beauty brands",
  "How to find my skin undertone",
  "Best drugstore lipstick under $15",
  "How to do a glass skin routine",
  "Best volumizing mascara",
  "How to contour for beginners",
  "What skincare ingredients should I avoid",
  "Best vitamin C serum",
  "How to treat hormonal acne",
  "Best haircare routine for damaged hair",
  "How to make my makeup last all day",
  "Best setting spray",
  "How to get rid of pores",
  "What is the 10-step Korean skincare routine",
  "Best eye cream for wrinkles",
  "How to do a face mask at home",
  "Best cruelty-free mascara",
  "Affordable dupes for luxury skincare",
];

/* ── Gemini 4-pointed star ── */
function SparkStar({ size = 24, id = 'a' }: { size?: number; id?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%"   stopColor="#f43f5e" />
          <stop offset="45%"  stopColor="#d946ef" />
          <stop offset="100%" stopColor="#818cf8" />
        </linearGradient>
      </defs>
      <path d="M12 2 C12 8 16 12 22 12 C16 12 12 16 12 22 C12 16 8 12 2 12 C8 12 12 8 12 2Z" fill={`url(#spark-${id})`} />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
      <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
      <line x1="12" y1="19" x2="12" y2="23"/>
      <line x1="8"  y1="23" x2="16" y2="23"/>
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  );
}

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width="11" height="11" viewBox="0 0 24 24"
          fill={i <= Math.round(rating) ? '#f59e0b' : 'none'}
          stroke="#f59e0b" strokeWidth="2">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
      <span className="text-[11px] text-gray-400 ml-0.5">{rating?.toFixed(1)}</span>
    </div>
  );
}

/* ── Inline product card shown under each routine step ── */
function InlineProductCard({ p, onAddToCart }: { p: Product; onAddToCart: (p: Product) => void }) {
  const bingUrl = `https://tse1.mm.bing.net/th?q=${encodeURIComponent(p.name + ' ' + p.brand)}&w=200&h=200&c=7`;
  const [src, setSrc] = useState<string | null>(p.imageUrl ?? null);
  const [tried, setTried] = useState(false);
  const onErr = () => { if (!tried) { setTried(true); setSrc(bingUrl); } else setSrc(null); };

  const reviews = p.reviews ?? [];
  const [reviewIdx, setReviewIdx] = useState(0);
  const canPrev = reviewIdx > 0;
  const canNext = reviewIdx < reviews.length - 1;

  return (
    <div className="mt-3 rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
      {/* ── Top: image + product details ── */}
      <div className="flex gap-3 sm:gap-4 p-3 sm:p-4">
        {/* Image */}
        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-gray-50 shrink-0 flex items-center justify-center p-1">
          {src
            ? <img src={src} alt={p.name} onError={onErr} className="w-full h-full object-contain" />
            : <span className="text-3xl">🧴</span>
          }
        </div>

        {/* Details */}
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          {p.isBestseller && (
            <span className="text-[9px] font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full w-fit">Bestseller</span>
          )}
          <p className="text-[13px] sm:text-[14px] font-bold text-gray-900 leading-snug line-clamp-2">{p.name}</p>
          <p className="text-[11px] sm:text-[12px] text-gray-500">{p.brand}</p>
          {p.subcategory && (
            <p className="text-[10px] text-gray-400 capitalize">{p.subcategory}</p>
          )}
          {p.description && (
            <p className="text-[11px] sm:text-[12px] text-gray-500 leading-snug line-clamp-2 mt-0.5">{p.description}</p>
          )}
          {/* Rating + price + Buy Now on same row */}
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {p.averageRating != null && (
              <>
                <StarRating rating={p.averageRating} />
                {p.reviewCount != null && (
                  <span className="text-[10px] text-gray-400">({p.reviewCount})</span>
                )}
              </>
            )}
            {p.price != null && (
              <span className="text-[13px] font-bold text-gray-900">Rs {p.price.toFixed(2)}</span>
            )}
            <button
              onClick={() => onAddToCart(p)}
              className="ml-auto px-3 py-1 rounded-full bg-rose-400 text-white text-[11px] font-semibold hover:bg-rose-500 active:scale-95 transition-all shrink-0"
            >
              Buy Now
            </button>
          </div>
        </div>
      </div>

      {/* ── Bottom: reviews carousel ── */}
      {reviews.length > 0 && (
        <div className="border-t border-gray-100 px-3 sm:px-4 py-3">
          <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Reviews</p>
          {/* Arrow | review card | Arrow */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setReviewIdx(i => Math.max(i - 1, 0))}
              disabled={!canPrev}
              className="w-7 h-7 rounded-full flex items-center justify-center border border-gray-200 text-gray-500 disabled:opacity-20 hover:bg-gray-50 transition-colors shrink-0"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="15 18 9 12 15 6"/></svg>
            </button>

            {(() => {
              const r = reviews[reviewIdx];
              return (
                <div className="flex-1 min-w-0 flex flex-col gap-1 bg-gray-50 rounded-xl px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-gray-700 truncate">{r.reviewer_name ?? 'Customer'}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {r.rating != null && (
                        <div className="flex items-center gap-0.5">
                          {[1,2,3,4,5].map(s => (
                            <svg key={s} width="10" height="10" viewBox="0 0 24 24"
                              fill={s <= Math.round(r.rating!) ? '#f59e0b' : 'none'}
                              stroke="#f59e0b" strokeWidth="2">
                              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                            </svg>
                          ))}
                        </div>
                      )}
                      {reviews.length > 1 && (
                        <span className="text-[10px] text-gray-400 ml-1">{reviewIdx + 1}/{reviews.length}</span>
                      )}
                    </div>
                  </div>
                  {r.comment && (
                    <p className="text-[11px] sm:text-[12px] text-gray-500 leading-snug">{r.comment}</p>
                  )}
                </div>
              );
            })()}

            <button
              onClick={() => setReviewIdx(i => Math.min(i + 1, reviews.length - 1))}
              disabled={!canNext}
              className="w-7 h-7 rounded-full flex items-center justify-center border border-gray-200 text-gray-500 disabled:opacity-20 hover:bg-gray-50 transition-colors shrink-0"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Render **bold** inline markdown ── */
function inlineBold(text: string) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 === 1
      ? <strong key={i} className="font-semibold text-gray-900">{part}</strong>
      : <span key={i}>{part}</span>
  );
}

/* ── Parse agent response into typed blocks ── */
type ParsedBlock =
  | { type: 'text';    text: string }
  | { type: 'heading'; text: string }
  | { type: 'step';    num: number; title: string; details: string[]; product?: Product }
  | { type: 'tip';     text: string };

function parseMessage(content: string, products: Product[]): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  const lines = content.split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // **Heading**
    const hm = line.match(/^\*\*(.+?)\*\*\s*$/);
    if (hm) { blocks.push({ type: 'heading', text: hm[1] }); i++; continue; }

    // Numbered step
    const sm = line.match(/^(\d+)[.)]\s+(.*)/);
    if (sm) {
      const title = sm[2].trim();
      const details: string[] = [];
      i++;
      while (i < lines.length && lines[i] !== '' && /^\s{2,}/.test(lines[i])) {
        details.push(lines[i].trim());
        i++;
      }
      const searchText = title.includes(':') ? title.split(':').slice(1).join(':').trim() : title;
      const product = products.find(p => {
        const pn = p.name.toLowerCase();
        return searchText.toLowerCase().includes(pn) || title.toLowerCase().includes(pn);
      });
      blocks.push({ type: 'step', num: parseInt(sm[1]), title, details, product });
      continue;
    }

    // Tip bullet
    const tm = line.match(/^[-–•]\s+(.*)/);
    if (tm) { blocks.push({ type: 'tip', text: tm[1].trim() }); i++; continue; }

    // Regular text
    if (line.trim()) blocks.push({ type: 'text', text: line });
    i++;
  }
  return blocks;
}

const HEADING_GRADIENT: Record<string, string> = {
  'Morning Routine': 'from-amber-400 to-rose-400',
  'Night Routine':   'from-indigo-400 to-violet-500',
};

/* ── Rich routine message renderer ── */
function RoutineMessageContent({ content, products, onAddToCart }: { content: string; products: Product[]; onAddToCart: (p: Product) => void }) {
  const blocks = parseMessage(content, products);
  return (
    <div className="space-y-0.5">
      {blocks.map((b, i) => {

        if (b.type === 'heading') {
          const grad = HEADING_GRADIENT[b.text] ?? 'from-rose-400 to-fuchsia-500';
          return (
            <div key={i} className={`${i > 0 ? 'mt-6' : 'mt-1'} mb-2 flex items-center gap-2`}>
              <span className={`w-1 h-5 rounded-full bg-gradient-to-b ${grad} shrink-0`} />
              <h3 className="text-[15px] sm:text-[16px] font-bold text-gray-900">{b.text}</h3>
            </div>
          );
        }

        if (b.type === 'step') {
          return (
            <div key={i} className="flex gap-2.5 items-start py-1.5 pl-1">
              <span className="w-5 h-5 rounded-full bg-gradient-to-br from-rose-400 to-fuchsia-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                {b.num}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] sm:text-[14px] font-semibold text-gray-800 leading-snug">{inlineBold(b.title)}</p>
                {b.details.map((d, j) => {
                  const ci = d.indexOf(':');
                  return (
                    <p key={j} className="text-[12px] sm:text-[13px] text-gray-500 mt-0.5 leading-snug">
                      {ci > -1
                        ? <><span className="font-medium text-gray-600">{d.slice(0, ci + 1)}</span>{d.slice(ci + 1)}</>
                        : d
                      }
                    </p>
                  );
                })}
                {b.product && <InlineProductCard p={b.product} onAddToCart={onAddToCart} />}
              </div>
            </div>
          );
        }

        if (b.type === 'tip') {
          return (
            <div key={i} className="flex gap-2 pl-3 py-0.5">
              <span className="text-fuchsia-400 shrink-0 text-sm leading-relaxed">•</span>
              <p className="text-[13px] text-gray-600 leading-relaxed">{inlineBold(b.text)}</p>
            </div>
          );
        }

        return (
          <p key={i} className="text-[14px] sm:text-[15px] text-gray-800 leading-[1.75]">
            {inlineBold(b.text)}
          </p>
        );
      })}
    </div>
  );
}

export default function Home() {
  const [messages, setMessages]     = useState<Message[]>([]);
  const [input, setInput]           = useState('');
  const [isLoading, setIsLoading]   = useState(false);
  const [showDrop, setShowDrop]     = useState(false);
  const [activeIdx, setActiveIdx]   = useState(-1);
  const [cartItems, setCartItems]   = useState<Product[]>([]);
  const [cartOpen, setCartOpen]     = useState(false);
  const bottomRef   = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dropRef     = useRef<HTMLDivElement>(null);

  const addToCart = (p: Product) => {
    setCartItems(prev => {
      const exists = prev.find(x => x.name === p.name && x.brand === p.brand);
      return exists ? prev : [...prev, p];
    });
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  /* Filter query pool against current input */
  const querySuggestions = useMemo(() => {
    const q = input.trim().toLowerCase();
    if (q.length < 2) return [];
    return QUERY_POOL.filter((s) => s.toLowerCase().includes(q)).slice(0, 5);
  }, [input]);

  /* Show/hide dropdown */
  useEffect(() => {
    setShowDrop(querySuggestions.length > 0);
    setActiveIdx(-1);
  }, [querySuggestions]);

  const resizeTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  };

  const handleSend = async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg || isLoading) return;

    setShowDrop(false);

    // Build the updated history locally so we can send it immediately
    const userMsg: Message = { id: crypto.randomUUID(), role: 'user', content: msg };
    const updatedMessages = [...messages, userMsg];

    setMessages(updatedMessages);
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setIsLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Send full conversation history so the agent remembers context
        body: JSON.stringify({
          messages: updatedMessages.map(({ role, content }) => ({ role, content })),
        }),
      });
      const data = await res.json();
      setMessages((p) => [
        ...p,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: data.response ?? "I'm here to help!",
          products: data.products ?? null,
        },
      ]);
    } catch {
      setMessages((p) => [
        ...p,
        { id: crypto.randomUUID(), role: 'assistant', content: "I'm having trouble connecting. Please try again." },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const selectSuggestion = (s: string) => {
    setInput(s);
    setShowDrop(false);
    setActiveIdx(-1);
    textareaRef.current?.focus();
    // resize after setting
    setTimeout(resizeTextarea, 0);
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showDrop) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => Math.min(i + 1, querySuggestions.length - 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(i - 1, -1));
        return;
      }
      if (e.key === 'Escape') {
        setShowDrop(false);
        setActiveIdx(-1);
        return;
      }
      if (e.key === 'Enter' && activeIdx >= 0) {
        e.preventDefault();
        selectSuggestion(querySuggestions[activeIdx]);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  /* Highlight the matching part of a suggestion */
  const highlight = (text: string, query: string) => {
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return <span>{text}</span>;
    return (
      <>
        {text.slice(0, idx)}
        <span className="font-semibold text-gray-900">{text.slice(idx, idx + query.length)}</span>
        {text.slice(idx + query.length)}
      </>
    );
  };

  const isChat = messages.length > 0;

  return (
    <div className="flex flex-col h-screen bg-white text-[#1f1f1f]">

      {/* ════ HEADER ════ */}
      <header className="flex-shrink-0 flex items-center justify-center px-4 py-3 z-10 border-b border-gray-100 relative">
        <div className="flex items-center gap-2">
          <SparkStar size={26} id="h" />
          <span className="text-[17px] font-semibold tracking-tight text-gray-800">Beauty AI</span>
        </div>
        {/* Cart icon */}
        <button
          onClick={() => setCartOpen(true)}
          className="absolute right-4 flex items-center justify-center w-9 h-9 rounded-full hover:bg-gray-100 transition-colors"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
          </svg>
          {cartItems.length > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
              {cartItems.length}
            </span>
          )}
        </button>
      </header>

      {/* ════ CART DRAWER ════ */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div className="flex-1 bg-black/30" onClick={() => setCartOpen(false)} />
          {/* Panel */}
          <div className="w-[320px] sm:w-[380px] bg-white h-full flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-4 py-4 border-b border-gray-100">
              <h2 className="text-[16px] font-bold text-gray-900">My Cart ({cartItems.length})</h2>
              <button onClick={() => setCartOpen(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors text-gray-500">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            {cartItems.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-gray-400">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
                </svg>
                <p className="text-[14px]">Your cart is empty</p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-3">
                {cartItems.map((item, i) => {
                  const bingUrl = `https://tse1.mm.bing.net/th?q=${encodeURIComponent(item.name + ' ' + item.brand)}&w=80&h=80&c=7`;
                  return (
                    <div key={i} className="flex gap-3 p-3 rounded-xl border border-gray-100 bg-gray-50">
                      <div className="w-14 h-14 rounded-lg overflow-hidden bg-white shrink-0 flex items-center justify-center border border-gray-100">
                        <img
                          src={item.imageUrl ?? bingUrl}
                          alt={item.name}
                          onError={(e) => { (e.target as HTMLImageElement).src = bingUrl; }}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-semibold text-gray-800 leading-snug line-clamp-2">{item.name}</p>
                        <p className="text-[11px] text-gray-400 mt-0.5">{item.brand}</p>
                        {item.price != null && (
                          <p className="text-[12px] font-bold text-gray-900 mt-1">Rs {item.price.toFixed(2)}</p>
                        )}
                      </div>
                      <button
                        onClick={() => setCartItems(prev => prev.filter((_, j) => j !== i))}
                        className="shrink-0 text-gray-300 hover:text-rose-400 transition-colors self-start mt-0.5"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            {cartItems.length > 0 && (
              <div className="px-4 py-4 border-t border-gray-100">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[13px] text-gray-500">Total</span>
                  <span className="text-[15px] font-bold text-gray-900">
                    Rs {cartItems.reduce((sum, x) => sum + (x.price ?? 0), 0).toFixed(2)}
                  </span>
                </div>
                <button className="w-full py-2.5 rounded-full bg-gradient-to-r from-rose-500 to-fuchsia-500 text-white text-[14px] font-semibold hover:opacity-90 transition-opacity">
                  Checkout
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ════ MAIN ════ */}
      <main className="flex-1 overflow-y-auto beauty-scroll">
        <div className="max-w-[680px] mx-auto px-3 sm:px-5">

          {/* Welcome */}
          {!isChat && (
            <div className="flex flex-col items-center justify-center min-h-[calc(100vh-140px)] gap-8 py-10">
              <div className="space-y-2 text-center w-full">
                <h1 className="text-[2rem] sm:text-[2.6rem] font-semibold leading-tight tracking-tight">
                  <span className="gemini-gradient">Hello, beauty lover.</span>
                </h1>
                <p className="text-[1.05rem] sm:text-[1.25rem] font-normal text-gray-400 leading-snug">
                  How can I help you today?
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 w-full">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s.title}
                    onClick={() => handleSend(s.title)}
                    className="flex flex-col justify-between text-left p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-gray-200 hover:border-gray-300 bg-[#fafafa] hover:bg-[#f3f3f3] transition-all duration-200 min-h-[100px] sm:min-h-[130px]"
                  >
                    <p className="text-[13px] sm:text-sm font-medium text-gray-700 leading-snug pr-4">{s.title}</p>
                    <span className="text-[1.4rem] sm:text-[1.6rem] self-end">{s.icon}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Chat */}
          {isChat && (
            <div className="flex flex-col gap-6 sm:gap-8 pt-6 sm:pt-8 pb-6">
              {messages.map((msg) => (
                <div key={msg.id}>
                  {msg.role === 'user' ? (
                    <div className="flex justify-end">
                      <div className="max-w-[85%] sm:max-w-[80%] px-4 sm:px-5 py-3 sm:py-3.5 rounded-[20px] sm:rounded-[22px] bg-[#f0f4f9] text-[14px] sm:text-[15px] text-gray-800 leading-relaxed whitespace-pre-wrap">
                        {msg.content}
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-3 sm:gap-4 items-start">
                      <div className="shrink-0 mt-0.5"><SparkStar size={22} id={msg.id} /></div>
                      <div className="flex-1 pt-0.5 min-w-0">
                        {msg.products && msg.products.length > 0
                          ? <RoutineMessageContent content={msg.content} products={msg.products} onAddToCart={addToCart} />
                          : <div className="text-[14px] sm:text-[15px] text-gray-800 leading-[1.75] whitespace-pre-wrap break-words">{inlineBold(msg.content)}</div>
                        }
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {isLoading && (
                <div className="flex gap-3 sm:gap-4 items-start">
                  <div className="shrink-0 mt-0.5 beauty-spin"><SparkStar size={22} id="loading" /></div>
                  <div className="flex items-center gap-1.5 pt-2">
                    <span className="w-2 h-2 rounded-full bg-rose-400 beauty-dot"    style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 rounded-full bg-fuchsia-400 beauty-dot" style={{ animationDelay: '200ms' }} />
                    <span className="w-2 h-2 rounded-full bg-violet-400 beauty-dot"  style={{ animationDelay: '400ms' }} />
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>
      </main>

      {/* ════ INPUT SECTION ════ */}
      <div className="flex-shrink-0 px-3 sm:px-4 pb-4 sm:pb-5 pt-2 border-t border-gray-100">
        <div className="max-w-[680px] mx-auto flex flex-col gap-2.5 sm:gap-3">

          {/* Chips removed */}
          {false && (
            <div className="flex gap-2 overflow-x-auto beauty-scrollbar pb-0.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.title}
                  onClick={() => handleSend(s.title)}
                  className="flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-[#f0f4f9] hover:bg-[#e4e8f0] text-[12px] sm:text-[13px] text-gray-600 font-medium whitespace-nowrap transition-colors shrink-0"
                >
                  <span>{s.icon}</span>
                  <span>{s.title}</span>
                </button>
              ))}
            </div>
          )}

          {/* Input pill + dropdown */}
          <div className="relative">

            {/* Suggestion dropdown */}
            {showDrop && (
              <div
                ref={dropRef}
                className="absolute bottom-full mb-2 left-0 right-0 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden z-50 beauty-dropdown"
              >
                {querySuggestions.map((s, i) => (
                  <button
                    key={s}
                    onMouseDown={(e) => { e.preventDefault(); selectSuggestion(s); }}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left text-[13px] sm:text-[14px] text-gray-600 transition-colors ${
                      i === activeIdx ? 'bg-[#f0f4f9] text-gray-900' : 'hover:bg-gray-50'
                    }`}
                  >
                    <span className="text-gray-400 shrink-0"><SearchIcon /></span>
                    <span className="truncate">{highlight(s, input.trim())}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Input pill */}
            <div className="flex flex-col rounded-[24px] sm:rounded-[28px] bg-[#f0f4f9] hover:bg-[#e8ecf5] focus-within:bg-[#e8ecf5] transition-colors px-4 sm:px-5 py-3 sm:py-3.5 gap-2.5 sm:gap-3">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => { setInput(e.target.value); resizeTextarea(); }}
                onKeyDown={onKey}
                onFocus={() => { if (querySuggestions.length > 0) setShowDrop(true); }}
                onBlur={() => setTimeout(() => setShowDrop(false), 150)}
                placeholder="Ask Beauty AI..."
                rows={1}
                className="w-full resize-none bg-transparent outline-none text-[14px] sm:text-[15px] text-gray-800 placeholder-gray-400 leading-relaxed max-h-36 sm:max-h-40"
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <button className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-gray-500 hover:bg-black/5 transition-colors">
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                    </svg>
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  {!input.trim() ? (
                    <button className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-gray-500 hover:bg-black/5 transition-colors">
                      <MicIcon />
                    </button>
                  ) : (
                    <button
                      onClick={() => handleSend()}
                      disabled={isLoading}
                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#1f1f1f] text-white flex items-center justify-center hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all hover:scale-105 active:scale-95"
                    >
                      <SendIcon />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <p className="text-center text-[11px] sm:text-[12px] text-gray-400">
            Beauty AI may make mistakes. Always consult a dermatologist for medical advice.
          </p>
        </div>
      </div>
    </div>
  );
}
