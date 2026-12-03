import { FileText, Landmark, Scale } from 'lucide-react'

interface WelcomeScreenProps {
  onSelectPrompt: (question: string) => void
}

const SUGGESTED_QUESTIONS = [
  'What is RERA and how does it protect homebuyers?',
  'What documents are required to buy a flat in India?',
  'What is an Encumbrance Certificate and why is it important?',
  'Explain carpet area, built-up area, and super built-up area with an example.',
  'What is stamp duty and registration in Karnataka?',
  'How does a home loan work in India?',
]

const HIGHLIGHTS = [
  {
    icon: Scale,
    title: 'Legal & RERA',
    desc: 'RERA rights, sale agreements, title checks & state portals',
    prompt:
      'Explain homebuyer rights under RERA in India, how to verify a project on state RERA portals, and key title checks before signing a sale agreement.',
  },
  {
    icon: FileText,
    title: 'Documentation',
    desc: 'EC, Sale Deed, Khata/Patta, OC/CC & property registration',
    prompt:
      'Explain the essential property documents in India—Encumbrance Certificate (EC), Sale Deed, Khata/Patta, and OC/CC—and the property registration process.',
  },
  {
    icon: Landmark,
    title: 'Finance & Tax',
    desc: 'Home loans, stamp duty, TDS u/s 194-IA & capital gains',
    prompt:
      'Explain how home loans, stamp duty, 1% TDS under Section 194-IA, and capital gains tax work for Indian property transactions.',
  },
]

export function WelcomeScreen({ onSelectPrompt }: WelcomeScreenProps) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center px-4 py-6 sm:py-8">
      <div className="mb-5 w-full max-w-md overflow-hidden rounded-2xl border border-blue-100 bg-white p-2 shadow-xs">
        <img
          src="/realiq-brand.jpg"
          alt="ReaLiQ AI — Your AI Real Estate Assistant"
          className="h-auto w-full rounded-xl object-contain"
        />
      </div>

      <h1 className="text-center text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
        Welcome to <span className="text-blue-700">ReaLiQ AI</span>
      </h1>
      <p className="mt-1 text-center text-sm font-medium text-blue-700 sm:text-base">
        Your AI Real Estate Assistant
      </p>
      <p className="mt-2 max-w-xl text-center text-sm leading-relaxed text-slate-600">
        Friendly, clear guidance on buying, selling, renting, RERA regulations, property documents,
        stamp duty, and home loans across India.
      </p>

      <div className="mt-6 grid w-full gap-3 sm:grid-cols-3">
        {HIGHLIGHTS.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.title}
              type="button"
              onClick={() => onSelectPrompt(item.prompt)}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-xs transition hover:border-blue-400 hover:bg-blue-50/50 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            >
              <div className="flex items-center gap-2 text-blue-700">
                <Icon className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wide">{item.title}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
            </button>
          )
        })}
      </div>

      <div className="mt-8 w-full">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Suggested Questions
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {SUGGESTED_QUESTIONS.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => onSelectPrompt(question)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm text-slate-700 shadow-xs transition hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-800"
            >
              {question}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
