export type Topic = { id: string; motion: string; tag: string }

/* Curated motions: balanced (defensible on both sides) and non-violent. */
export const TOPICS: Topic[] = [
  { id: 'transit', motion: 'Public transit should be free at the point of use.', tag: 'Cities' },
  { id: 'remote', motion: 'Remote work is better for society than office work.', tag: 'Work' },
  { id: 'homework', motion: 'Homework should be abolished in primary schools.', tag: 'Education' },
  { id: 'fourday', motion: 'A four-day work week should become the standard.', tag: 'Labour' },
  { id: 'aiart', motion: 'AI-generated art should be eligible for copyright.', tag: 'Technology' },
  { id: 'voting', motion: 'Voting in national elections should be compulsory.', tag: 'Democracy' },
  { id: 'space', motion: 'Public funding for space exploration should increase.', tag: 'Science' },
  { id: 'ageverify', motion: 'Social media platforms should verify every user’s age.', tag: 'Online life' },
]

export const DIFFICULTIES = [
  { id: 'rookie', label: 'Rookie', blurb: 'Friendly sparring. One point per turn, the occasional hint.' },
  { id: 'tactical', label: 'Tactical', blurb: 'Claim, warrant, strike. NEXUS goes for your weakest link.' },
  { id: 'apex', label: 'Apex', blurb: 'Ruthless. Names every fallacy and demands evidence.' },
] as const

export const MODES = [
  { id: 'standard', label: 'Standard', blurb: 'Three rounds: Opening, Rebuttal, Closing. 90 seconds each.' },
  { id: 'crossexam', label: 'Cross-Exam', blurb: 'Five rapid exchanges, 30 seconds each. Then the roles swap.' },
] as const
