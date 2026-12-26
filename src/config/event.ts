import { site, base } from './deployment.mjs';
export const event = {
  name: 'FUTURE FOUNDERS',
  subtitle: 'Entrepreneurship Summit',
  organizer: 'Funology',
  conclave: 'Columbia Youth Conclave',
  arena: 'Arena 02: Entrepreneurship',
  venue: 'Columbia Professional University',
  city: 'Raipur, Chhattisgarh',
  tagline: 'Your ideas. Your stage. Your moment.',
  heroLead: 'Don’t just dream of becoming a founder.',
  heroAccent: 'Start becoming one.',
  posterLine: 'Pitch it. Build it. Brand it.',
  dateLabel: 'Sunday, 10 January 2027',
  dateShort: '10 January 2027',
  // Provisional: confirm with organisers before launch.
  startTimeProvisional: true,
  deadlineTimeProvisional: true,
  startDate: '2027-01-10T09:00:00+05:30',
  deadlineLabel: '6 January 2027',
  // End of the registration date in IST. Confirm exact closing time before public launch.
  deadline: '2027-01-06T23:59:59+05:30',
  entry: 'Absolutely FREE',
  eligibility: 'Class 9 to undergraduate, any stream, any background.',
  registration: 'https://forms.gle/8tF8EDnUbGDWzpV66',
  whatsapp: 'https://wa.me/919179900970',
  phone: '+91 91799 00970',
  tel: 'tel:+919179900970',
  dress: 'Western formals',
  travel: 'Buses will be provided',
  preparation: 'War room available; AI, audio and visuals allowed',
  keynoteTimeConfirmed: false,
  keynoteTime: '3:30 PM',
  founderName: null as string | null,
  founderPlaceholder: 'Shark Tank India entrepreneur, to be revealed',
  canonical: site + base.replace(/\/+$/, ''),
  analyticsEnabled: false,
  prizes: { winner: 10000, runnerUp: 5000, brand: 'Best Brand Award' },
  stages: [
    {minutes:5,title:'The Launchpad',description:'Your pitch.'},
    {minutes:3,title:'The Hot Seat',description:'Questions from the panel.'},
    {minutes:2,title:'Expert Turntables',description:'Experts rotate between tables. This time, you ask the questions.'}
  ],
  deck: [
    ['A strong hook','Open with something they’ll remember.'],
    ['Your branding','Name, logo and identity.'],
    ['Concept highlights','What it is and why it matters.'],
    ['Visuals','Illustrations, photos, videos.'],
    ['Revenue stream','How you expect to earn.'],
    ['Market analysis','Who will buy, and who competes.']
  ],
  brandSteps: [
    ['Draw your brief','Pick a paper in a thermocol ball from the fish bowl.'],
    ['Meet your new team','Teams are randomly sorted. Nobody from your previous team can be on your new one.'],
    ['Build it','1 hour to develop your concept in the war room.'],
    ['Present','3 minutes, then questions from the audience and the chair.']
  ],
  briefs: ['Coke launches a lipstick.','A sneaker brand launches a café.','A music app launches a backpack.','A chocolate brand launches a fitness studio.','A camera brand launches a journal.','A travel company launches a perfume.','A coffee chain launches a board game.','An ice cream brand launches a streetwear label.','A bicycle brand launches a watch.','A stationery brand launches a breakfast cereal.'],
  questions: ['What did you get wrong in your first year?','How did you find your first paying customer?','What would you test first if you had my idea?'],
  unlocks: [
    ['Second shot','Present your idea to the founder again.'],
    ['Internships','Internship opportunities in the founder’s business.'],
    ['Behind the scenes','Visit the factory or workplace when the summer internship ends.']
  ],
  canvas: [
    ['The Hook','One line that makes people look up.'],
    ['The Problem','What’s broken, and for whom?'],
    ['The Solution','What are you offering?'],
    ['The Market','Who buys it? How many are there?'],
    ['The Money','Price, cost and revenue.'],
    ['The Edge','Why you and not someone else?']
  ],
  checklist: ['Registration submitted','Pitch deck ready, with an offline copy','Pitch rehearsed within 5 minutes','Western formals ready','One question for the founder'],
  logos: {
    event: {name:'Future Founders Entrepreneurship Summit',file:'future-founders',width:1000,height:395},
    funology: {name:'Funology, Learning Made Fun',file:'funology',width:500,height:158},
    cpu: {name:'Columbia Professional University',file:'cpu',width:427,height:400},
    conclave: {name:'Columbia Youth Conclave',file:'columbia-youth-conclave',width:500,height:190}
  }
};
export const inr=(value:number)=>'₹'+value.toLocaleString('en-IN');
export const faq = [
  ['Who can take part?',event.eligibility],
  ['How much does it cost?', 'Entry is absolutely free.'],
  ['How do I register?', 'Complete the registration form linked on this website.'],
  ['What should I bring?', 'Prepare your pitch deck with an offline copy, rehearse your pitch within five minutes, and bring one question for the founder.'],
  ['What is the dress code?',event.dress+'.'],
  ['Is travel provided?',event.travel+'.'],
  ['Can I use AI in my pitch?', 'Yes. AI, audio and visuals are all allowed. Use AI creatively; delivery counts for more than the slides.'],
  ['Do I need a startup already?', 'No. Bring a business idea, or just the curiosity to explore entrepreneurship.'],
  ['What can I win?', `PitchTank winner: ${inr(event.prizes.winner)}; runner-up: ${inr(event.prizes.runnerUp)}. Brandathon offers the ${event.prizes.brand}. Best pitch and runner-up unlock founder opportunities.`],
  ['When do registrations close?',event.deadlineLabel+'.']
];
export const metaTitle = `Future Founders | Entrepreneurship Summit, Raipur | 10 Jan 2027`;
export const metaDescription = `Pitch your idea, build a brand and meet a founder at ${event.name}, ${event.dateShort} at ${event.venue}, Raipur. Free entry for Class 9 to undergraduate students.`;
export const pages=[
 ['','Future Founders','Your ideas. Your stage. Your moment.','Join me at Future Founders!'],
 ['pitchtank','PitchTank','Your idea. Their questions. One stage.','Got an idea? Pitch it for a chance to win '+inr(event.prizes.winner)+'.'],
 ['brandathon','Brandathon','A brand from scratch, against the clock.','Can we turn a surprise brief into a brand in one hour?'],
 ['meet-da-founder','Meet Da Founder','The story behind the brand, live on stage.','Ask a Shark Tank India entrepreneur your question live.'],
 ['founders-canvas','Founder’s Canvas','Six boxes. One clear pitch.','Use this free toolkit to shape your idea and practise your pitch.'],
 ['register','Register','Your seat is waiting.','Come to Future Founders with me!']
]
export const posters:Record<string,string>={}
export const closeForm=true
