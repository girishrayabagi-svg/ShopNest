import { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { api } from '../lib/api';

interface SupportViewProps {
  defaultTab?: 'contact' | 'shipping' | 'returns' | 'about';
  onToast: (kind: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export function SupportView({ defaultTab = 'contact', onToast }: SupportViewProps) {
  const [tab, setTab] = useState<'contact' | 'shipping' | 'returns' | 'about'>(defaultTab);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [topic, setTopic] = useState<'order' | 'return' | 'product' | 'general'>('order');
  const [orderCode, setOrderCode] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentId, setSentId] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await api.submitInquiry({
        name,
        email,
        phone: phone || undefined,
        topic,
        orderCode: orderCode || undefined,
        message,
      });
      setSentId(res.inquiry.id);
      setMessage('');
      setOrderCode('');
      onToast('success', 'Request submitted', 'Our support team received your message.');
    } catch (err) {
      onToast('error', 'Could not send message', err instanceof Error ? err.message : 'Please check your input.');
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-slate-900">Support & Policies</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Get help with orders, returns, shipping timelines, or send a direct inquiry to our Bengaluru support desk.
        </p>
      </div>

      <div className="mb-6 flex flex-wrap gap-1 rounded-xl bg-slate-200/70 p-1">
        {[
          { id: 'contact' as const, label: 'Contact Us' },
          { id: 'shipping' as const, label: 'Shipping Policy' },
          { id: 'returns' as const, label: 'Returns & Refunds' },
          { id: 'about' as const, label: 'About & Terms' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap transition ${
              tab === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'contact' ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_320px]">
          <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-slate-900">Send a Message</h2>
            {sentId ? (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-semibold">Ticket saved ({sentId})</p>
                  <p className="text-xs opacity-80">We typically reply within one business day.</p>
                </div>
              </div>
            ) : null}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Name *</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Email *</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Topic</span>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as 'order' | 'return' | 'product' | 'general')}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500"
                >
                  <option value="order">Order Help</option>
                  <option value="return">Return / Refund</option>
                  <option value="product">Product Question</option>
                  <option value="general">General</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Order Code</span>
                <input
                  type="text"
                  value={orderCode}
                  onChange={(e) => setOrderCode(e.target.value.toUpperCase())}
                  placeholder="Optional"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 font-mono text-sm uppercase outline-none focus:border-brand-500"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">Phone</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500"
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">How can we help? *</span>
              <textarea
                required
                rows={4}
                minLength={10}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share details so we can resolve your request quickly..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500"
              />
            </label>
            <button
              type="submit"
              disabled={sending}
              className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {sending ? 'Sending...' : 'Submit Inquiry'}
            </button>
          </form>

          <aside className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            <h3 className="font-display text-base font-bold text-slate-900">Direct Contact</h3>
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
              <span>123 MG Road, Bengaluru, Karnataka 560001</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 shrink-0 text-brand-700" />
              <span>+91 90000 00000</span>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 shrink-0 text-brand-700" />
              <span>support@shopnest.in</span>
            </div>
            <p className="border-t border-slate-100 pt-4 text-xs text-slate-500">
              All inquiries are saved directly in the store backend and visible in the Admin Console inbox.
            </p>
          </aside>
        </div>
      ) : null}

      {tab === 'shipping' ? (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700">
          <h2 className="font-display text-xl font-bold text-slate-900">Shipping Policy</h2>
          <p>
            Orders placed before 2:00 PM IST ship the same business day from our Bengaluru fulfillment center. Standard delivery takes 3–5 business days across India.
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li><strong>Standard Delivery (3–5 days):</strong> FREE on orders of ₹499 and above; ₹49 below ₹499.</li>
            <li><strong>Express Air Delivery (1–2 days):</strong> ₹99 flat rate.</li>
            <li><strong>Same-Day Delivery:</strong> ₹149 in Bengaluru, Mumbai, and Delhi NCR when ordered before 12:00 PM.</li>
          </ul>
        </div>
      ) : null}

      {tab === 'returns' ? (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700">
          <h2 className="font-display text-xl font-bold text-slate-900">Returns & Refunds</h2>
          <p>
            Most items are eligible for a hassle-free 7-day return or replacement window from the date of delivery, provided original packaging and tags are intact.
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Orders in <strong>Order Placed</strong> or <strong>Confirmed</strong> state can be cancelled immediately from Track Order.</li>
            <li>Cancelled prepaid orders are refunded to the original payment source within 3–5 business days.</li>
            <li>Grocery and opened personal-care serums are non-returnable unless damaged or defective on arrival.</li>
          </ul>
        </div>
      ) : null}

      {tab === 'about' ? (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700">
          <h2 className="font-display text-xl font-bold text-slate-900">About ShopNest & Terms</h2>
          <p>
            ShopNest is a single-vendor online marketplace based in Bengaluru delivering electronics, fashion, home essentials, beauty, groceries, sports gear, and accessories sourced from authorised distributors.
          </p>
          <p className="text-slate-600">
            Privacy: Customer details are used strictly to process orders, provide tracking, and answer support inquiries. Grievance Officer: grievance@shopnest.in.
          </p>
        </div>
      ) : null}
    </section>
  );
}
