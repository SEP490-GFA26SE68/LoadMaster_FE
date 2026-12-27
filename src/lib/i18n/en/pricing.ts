import type { Dictionary } from '../types'
import type { pricing as source } from '../vi/pricing'

export const pricing = {
  title: 'Pricing',
  lede: 'The plans differ in optimizations per month and algorithm tier. Every plan includes 3D load optimization, route optimization and the 3D Planner.',
  cta: 'Talk to us',
  hero: {
    question: 'How many optimization runs do you do a month?',
    math: {
      one: '{count} × {cost} credits = {credits} credits a month',
      other: '{count} × {cost} credits = {credits} credits a month',
    },
  },
  load: {
    used: 'Uses {percent}% of credits',
    tiny: 'Uses under 1% of credits',
    over: 'Not enough — needs {credits} credits',
    unlimited: 'Unlimited credits',
    capacity: '{credits} credits / month',
    overlay: 'Unlimited',
  },
  creditNote: {
    one: 'One 3D load optimization run uses {count} credit and gives up to three plans to compare. Route optimization uses no credits.',
    other: 'One 3D load optimization run uses {count} credits and gives up to three plans to compare. Route optimization uses no credits.',
  },
  figuresNote: {
    one: 'Optimizations and price per run are worked out from each plan’s price and monthly credits, at {count} credit per run.',
    other: 'Optimizations and price per run are worked out from each plan’s price and monthly credits, at {count} credits per run.',
  },
  planNames: { BASIC: 'Basic', PRO: 'Pro', ULTIMATE: 'Ultimate AI' },
  perMonth: '/ month',
  figures: {
    runsLabel: '3D optimizations per month',
    unlimited: 'Unlimited optimizations',
    perRun: '≈ {price} per optimization',
    reruns: { one: 'or {count} rerun', other: 'or {count} reruns' },
  },
  credits: 'Credits per month',
  algorithm: 'Algorithm tier',
  tiers: { EP_DBLF: 'Standard', EP_DBLF_GA: 'Advanced', EP_DBLF_GA_AI: 'AI (Lumo Ultimate)' },
  tierShort: { EP_DBLF: 'Standard', EP_DBLF_GA: 'Advanced', EP_DBLF_GA_AI: 'AI' },
  edgeLabel: 'Algorithm tier',
  edge: {
    EP_DBLF: 'EP-DBLF: fast packing into the deepest, lowest free spot.',
    EP_DBLF_GA: 'Adds SA to search for a better layout for each plan A · B · C.',
    EP_DBLF_GA_AI: 'Adds Lumo Ultimate AI learned from data, with SA as a fallback.',
  },
  tierNote: 'The demo currently optimizes at the Standard tier for every plan.',
  essentials: {
    title: 'Every plan includes',
    items: {
      candidates: 'Up to three plans per 3D optimization run, with a table of figures to compare',
      route: 'Delivery route optimization, no credits used',
      planner: '3D Planner: step through the load, adjust by hand and approve',
      pins: 'Pin packages in the 3D Planner and rerun with pinned packages kept in place',
      scan: 'Warehouse and driver screens scan QR codes to check each package',
      assistant: 'Lumo AI assistant inside the app',
    },
  },
  contactPlan: 'Talk to us',
  consult: 'Talk to us',
  trial: 'Free trial',
  contactPlanName: 'about the {name} plan',
  manage: 'Manage your company plan',
  signUpNote: 'Want to use a plan? Send a contact request and the LoadMaster team opens a company account after talking with you.',
  signUpNoteSelf: 'Want to use a plan? You register the company account yourself: get started right away by choosing a plan and paying, or try the Basic plan for free — the LoadMaster team reviews trial requests before the account opens.',
  loading: 'Loading pricing',
  empty: 'No plan is on sale right now.',
  error: 'Could not load the pricing.',
  retry: 'Try again',
} satisfies Dictionary<typeof source>
