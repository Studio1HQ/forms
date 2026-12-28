import type { IconName } from "@/components/silver";

/**
 * Every ready-made form, without its questions, so the browser can suggest one while someone types.
 * The questions are in templates.ts and templates-business.ts. In "words", what comes before "|" decides, and what comes after only hints.
 */
type Entry = { id: string; name: string; about: string; group: string; icon: IconName; words: string; topic?: true };

export const TEMPLATE_LIST = [
  { id: "hackathon", name: "Hackathon registration", about: "Teams, projects, a GitHub star check and referral codes", group: "Events", icon: "trophy", words: "hackathon hack codefest buildathon | coding team project github star register registration weekend", topic: true },
  { id: "event", name: "Event sign-up", about: "Attendance, dietary needs and accessibility", group: "Events", icon: "ticket", words: "event signup fest festival summit attendee | register registration join attend ticket company dietary", topic: true },
  { id: "meetup", name: "Community meetup", about: "Who is coming, and what they want to hear", group: "Events", icon: "people", words: "meetup community gathering | event register registration signup attend talk", topic: true },
  { id: "workshop", name: "Workshop registration", about: "Experience, goals and what people will bring", group: "Events", icon: "bulb", words: "workshop bootcamp masterclass training | session register registration signup learn event", topic: true },
  { id: "webinar", name: "Webinar registration", about: "Contact details and questions for the speaker", group: "Events", icon: "video", words: "webinar livestream | online stream register registration signup live event zoom", topic: true },
  { id: "rsvp", name: "Invitation reply", about: "Yes or no, guests and meals", group: "Events", icon: "email", words: "rsvp invitation invite party wedding birthday dinner celebration | guest reply attend" },
  { id: "checkin", name: "Event sign-in", about: "Record who arrived on the day", group: "Events", icon: "agreement", words: "signin checkin attendance arrival visitor | event sheet register door" },
  { id: "volunteer", name: "Volunteer sign-up", about: "Roles, availability and experience", group: "Events", icon: "heart", words: "volunteer volunteering helper | help signup role shift event" },
  { id: "sponsor", name: "Sponsor enquiry", about: "Company, goals and budget", group: "Events", icon: "megaphone", words: "sponsor sponsorship partner partnership | company budget brand event" },
  { id: "mentor", name: "Mentor or judge application", about: "Expertise, links and availability", group: "Events", icon: "star", words: "mentor judge mentorship jury | expert application apply hackathon" },
  { id: "conference", name: "Conference registration", about: "Tickets, days and sessions", group: "Events", icon: "ticket", words: "conference congress convention | register registration ticket session event delegate", topic: true },
  { id: "exhibitor", name: "Exhibitor booth request", about: "Booth size, products and needs", group: "Events", icon: "bag", words: "exhibitor booth stall expo exhibition | event company space request" },
  { id: "travel", name: "Guest travel details", about: "Flights, hotel and visa", group: "Events", icon: "share", words: "travel flight hotel visa accommodation | speaker guest arrival trip stay" },
  { id: "award", name: "Award nomination", about: "Who deserves it, and why", group: "Events", icon: "trophy", words: "award nomination nominate nominee | prize winner" },
  { id: "press", name: "Press pass request", about: "Publication, role and access", group: "Events", icon: "mic", words: "press journalist media accreditation | pass reporter event" },
  { id: "scorecard", name: "Judging scorecard", about: "Scores and comments for each project", group: "Events", icon: "star", words: "scorecard judging scoring score | judge project hackathon evaluation" },
  { id: "tournament", name: "Tournament registration", about: "Players, teams and category", group: "Events", icon: "trophy", words: "tournament league sport match game esport | register registration team player" },
  { id: "planning", name: "Event planning request", about: "Venue, budget and services", group: "Events", icon: "date", words: "planning planner organise organize | event venue request" },

  { id: "speaker", name: "Speaker proposal", about: "Talk title, summary and speaker details", group: "Submissions", icon: "mic", words: "speaker proposal cfp talk presenter | session call paper conference" },
  { id: "contest", name: "Contest entry", about: "Entry details and rules", group: "Submissions", icon: "trophy", words: "contest competition | entry enter submit win prize" },
  { id: "project", name: "Hackathon project submission", about: "Team, code and demo links", group: "Submissions", icon: "github", words: "submission submit project demo devpost | hackathon team repository code" },
  { id: "article", name: "Article submission", about: "Title, draft and author details", group: "Submissions", icon: "paragraph", words: "article blog guestpost writer | submission submit content post draft" },
  { id: "paper", name: "Research paper submission", about: "Abstract, authors and files", group: "Submissions", icon: "file", words: "paper abstract journal academic | submission submit research conference" },
  { id: "pitch", name: "Startup pitch", about: "Problem, market and traction", group: "Submissions", icon: "megaphone", words: "startup pitch founder investor accelerator incubator deck | submission application submit funding" },
  { id: "app", name: "App or tool listing", about: "Name, link and category", group: "Submissions", icon: "section", words: "app plugin directory listing integration | submission submit tool product launch" },
  { id: "artwork", name: "Creative work submission", about: "Art, photo, film or music", group: "Submissions", icon: "image", words: "artwork art film music song gallery exhibition | submission submit photo creative portfolio" },
  { id: "hosting", name: "Host an event", about: "Format, venue and audience", group: "Submissions", icon: "home", words: "host hosting organizer organiser | event chapter community meetup run venue" },
  { id: "listing", name: "Event listing", about: "Date, place and link", group: "Submissions", icon: "date", words: "listing calendar | event submission submit publish add" },
  { id: "resource", name: "Resource submission", about: "A link and why it helps", group: "Submissions", icon: "link", words: "resource | submission submit share link community" },

  { id: "interest", name: "Interest form", about: "Collect names before something opens", group: "Marketing", icon: "bulb", words: "interest interested waitlist waiting preregister prelaunch earlyaccess beta | launch notify register list" },
  { id: "newsletter", name: "Newsletter sign-up", about: "Email address and topics", group: "Marketing", icon: "email", words: "newsletter subscribe subscription mailing | email update signup list" },
  { id: "ambassador", name: "Ambassador application", about: "Campus, community and motivation", group: "Marketing", icon: "megaphone", words: "ambassador campus evangelist | application apply college student community programme program" },
  { id: "beta", name: "Beta tester application", about: "Device, availability and interest", group: "Marketing", icon: "bug", words: "beta tester alpha | test early product application" },
  { id: "testimonial", name: "Testimonial", about: "A rating and a quote you can publish", group: "Marketing", icon: "chat", words: "testimonial quote endorsement | customer review story" },
  { id: "referral", name: "Refer a friend", about: "Their details and why it suits them", group: "Marketing", icon: "share", words: "referral refer friend | recommend invite" },
  { id: "affiliate", name: "Affiliate application", about: "Audience and promotion plans", group: "Marketing", icon: "link", words: "affiliate | application partner programme program promote commission" },
  { id: "creator", name: "Creator collaboration", about: "Channels, audience and ideas", group: "Marketing", icon: "video", words: "creator influencer collaboration collab ugc | brand channel content" },
  { id: "giveaway", name: "Giveaway entry", about: "Contact details and rules", group: "Marketing", icon: "heart", words: "giveaway raffle sweepstake lottery draw | entry win prize enter" },
  { id: "download", name: "Guide download", about: "Work details in return for a file", group: "Marketing", icon: "file", words: "download ebook whitepaper guide gated | lead resource report" },

  { id: "feedback", name: "Event feedback", about: "Ratings, highlights and what to improve", group: "Feedback", icon: "chat", words: "feedback survey review | event rate rating opinion attended improve experience" },
  { id: "satisfaction", name: "Customer satisfaction", about: "How likely people are to recommend you, and why", group: "Feedback", icon: "star", words: "satisfaction customer nps csat testimonial | survey feedback review rating recommend service" },
  { id: "feature", name: "Feature request", about: "The idea, the problem and how much it matters", group: "Feedback", icon: "bulb", words: "feature idea suggestion | request product feedback improve roadmap" },
  { id: "bug", name: "Bug report", about: "Steps, expected result and severity", group: "Feedback", icon: "bug", words: "bug issue error defect crash | report problem software broken" },
  { id: "team", name: "Team survey", about: "Workload, support and what to change", group: "People", icon: "people", words: "employee staff workplace engagement pulse | survey team feedback anonymous work" },
  { id: "leave", name: "Time off request", about: "Dates, type and cover", group: "People", icon: "date", words: "leave vacation holiday pto absence sick timeoff | request day off employee" },
  { id: "onboarding", name: "New employee details", about: "Contact, equipment and emergency contact", group: "People", icon: "people", words: "onboarding joining newhire | employee new detail welcome starter" },
  { id: "exit", name: "Exit interview", about: "Reasons for leaving and advice", group: "People", icon: "share", words: "exit offboarding resignation | interview leaving employee" },
  { id: "review", name: "Performance self-review", about: "Achievements, goals and support", group: "People", icon: "star", words: "performance appraisal selfreview | review employee goal year self" },
  { id: "learning", name: "Training request", about: "Course, cost and benefit", group: "People", icon: "book", words: "upskilling training | request course conference employee budget" },
  { id: "remote", name: "Remote work request", about: "Days, dates and reason", group: "People", icon: "laptop", words: "remote wfh hybrid telework | work home request" },
  { id: "timesheet", name: "Timesheet", about: "Hours by week and project", group: "People", icon: "time", words: "timesheet hour overtime | week work log" },
  { id: "recognition", name: "Employee recognition", about: "Thank a colleague for their work", group: "People", icon: "heart", words: "recognition kudos appreciation shoutout | employee colleague thank" },
  { id: "suggestion", name: "Suggestion box", about: "An idea, with or without a name", group: "People", icon: "bulb", words: "suggestion box | idea anonymous improve" },
  { id: "concern", name: "Workplace concern", about: "What happened and who to contact", group: "People", icon: "shield", words: "concern grievance harassment discrimination | workplace report hr employee" },
  { id: "poll", name: "Quick poll", about: "One question and a comment", group: "Feedback", icon: "scale", words: "poll vote voting ballot | choose opinion question quick" },
  { id: "market", name: "Market research survey", about: "Buying habits and prices", group: "Feedback", icon: "scale", words: "market research demographic | survey customer price buy" },
  { id: "fit", name: "Product-market fit survey", about: "What people would miss", group: "Feedback", icon: "heart", words: "pmf fit disappointed | product market survey" },
  { id: "usability", name: "Usability test feedback", about: "Where people got stuck", group: "Feedback", icon: "laptop", words: "usability ux prototype | test task user feedback" },
  { id: "interview", name: "User interview sign-up", about: "Tools, availability and recording", group: "Feedback", icon: "mic", words: "interview researcher | user research signup call" },
  { id: "website", name: "Website feedback", about: "Purpose, success and rating", group: "Feedback", icon: "laptop", words: "website site webpage | feedback visitor page" },
  { id: "training", name: "Training feedback", about: "Content, trainer and pace", group: "Feedback", icon: "book", words: "training trainer | feedback session course learn" },
  { id: "brand", name: "Brand awareness survey", about: "Who knows you, and what they think", group: "Feedback", icon: "megaphone", words: "brand awareness perception | survey marketing" },
  { id: "cancel", name: "Cancellation survey", about: "Why people leave", group: "Feedback", icon: "remove", words: "cancellation cancel churn unsubscribe leaving | survey reason account" },

  { id: "job", name: "Job application", about: "Experience, portfolio, notice period and location", group: "Hiring", icon: "briefcase", words: "job hiring career vacancy recruitment recruiting candidate resume | application apply engineer developer designer role position work cv portfolio" },
  { id: "internship", name: "Internship application", about: "College, skills and start date", group: "Hiring", icon: "book", words: "internship intern trainee apprentice | application apply student college job" },
  { id: "candidate", name: "Candidate scorecard", about: "Skills, strengths and a decision", group: "Hiring", icon: "star", words: "candidate interviewer scorecard | interview hiring score feedback" },
  { id: "staffreferral", name: "Employee referral", about: "A candidate and why they fit", group: "Hiring", icon: "people", words: "referral employee | refer candidate job hire" },
  { id: "reference", name: "Reference check", about: "Work history and reliability", group: "Hiring", icon: "agreement", words: "reference referee | check candidate employer" },
  { id: "freelancer", name: "Freelancer application", about: "Skills, rate and availability", group: "Hiring", icon: "laptop", words: "freelancer freelance contractor consultant | application rate portfolio" },
  { id: "scholarship", name: "Scholarship or grant application", about: "Background, need and plans", group: "Education", icon: "trophy", words: "scholarship grant fellowship bursary funding | application apply student" },

  { id: "contact", name: "Contact form", about: "A name, an email and a message", group: "Sales and service", icon: "chat", words: "contact enquiry inquiry message | question touch reach website" },
  { id: "quote", name: "Quote request", about: "Services, budget and timing", group: "Sales and service", icon: "paragraph", words: "quote quotation estimate pricing lead | request project budget service client" },
  { id: "booking", name: "Appointment booking", about: "Preferred date, time and reason", group: "Sales and service", icon: "date", words: "appointment booking book reservation reserve consultation schedule | date time slot call demo meeting" },
  { id: "order", name: "Order form", about: "Items, quantity and delivery address", group: "Sales and service", icon: "bag", words: "order merch merchandise purchase tshirt swag | buy product delivery size shipping" },
  { id: "support", name: "Support request", about: "The problem, its urgency and account details", group: "Sales and service", icon: "settings", words: "support helpdesk complaint | help issue problem request ticket customer" },
  { id: "demo", name: "Demo request", about: "Company, size and interests", group: "Sales and service", icon: "video", words: "demo demonstration trial | request product sales book" },
  { id: "lead", name: "Sales enquiry", about: "Needs, budget and timing", group: "Sales and service", icon: "coin", words: "sales prospect lead qualification | enquiry inquiry contact company" },
  { id: "reseller", name: "Reseller application", about: "Regions, products and experience", group: "Sales and service", icon: "share", words: "reseller distributor dealer franchise | application partner sell" },
  { id: "client", name: "Client onboarding", about: "Contacts, goals and billing", group: "Sales and service", icon: "briefcase", words: "client onboarding kickoff | customer project new intake" },
  { id: "creative", name: "Design brief", about: "Audience, message and deadline", group: "Sales and service", icon: "design", words: "design creative brief logo | project agency content" },
  { id: "callback", name: "Callback request", about: "Phone number and a good time", group: "Sales and service", icon: "phone", words: "callback | call phone request" },
  { id: "refund", name: "Return or refund request", about: "Order, reason and what they want", group: "Sales and service", icon: "remove", words: "refund return exchange | order item product request" },
  { id: "warranty", name: "Warranty claim", about: "Product, purchase and fault", group: "Sales and service", icon: "shield", words: "warranty guarantee | claim product repair serial" },
  { id: "catering", name: "Catering order", about: "Guests, menu and delivery", group: "Sales and service", icon: "bag", words: "catering menu food | order event lunch" },
  { id: "table", name: "Restaurant reservation", about: "Date, time and party size", group: "Sales and service", icon: "date", words: "restaurant table dining | reservation reserve booking dinner" },
  { id: "complaint", name: "Complaint form", about: "What went wrong and how to fix it", group: "Sales and service", icon: "chat", words: "complaint complain | problem customer unhappy" },

  { id: "course", name: "Course registration", about: "Course, level and preferred schedule", group: "Education", icon: "book", words: "course class enrolment enrollment enrol enroll tuition | register registration student school learn" },
  { id: "quiz", name: "Quiz", about: "Choice and short answer questions", group: "Education", icon: "questions", words: "quiz test exam assessment trivia | question answer student score" },
  { id: "admission", name: "Admission application", about: "Student, contact and past schools", group: "Education", icon: "book", words: "admission | school college application student apply" },
  { id: "classfeedback", name: "Course feedback", about: "Teaching, workload and results", group: "Education", icon: "star", words: "teacher lecturer | course class feedback student rate rating survey" },
  { id: "permission", name: "Parent permission", about: "Activity, health needs and approval", group: "Education", icon: "agreement", words: "parent permission guardian fieldtrip | consent school trip child" },
  { id: "tutor", name: "Tutoring request", about: "Subject, level and schedule", group: "Education", icon: "people", words: "tutor tutoring | student lesson request learn" },
  { id: "alumni", name: "Alumni update", about: "Current work and ways to help", group: "Education", icon: "people", words: "alumni alumnus graduate | update college school" },
  { id: "study", name: "Research consent", about: "Agreement to take part in a study", group: "Education", icon: "agreement", words: "study participant irb | research consent agree" },

  { id: "ithelp", name: "IT help request", about: "The problem, its urgency and the device", group: "IT and operations", icon: "laptop", words: "it helpdesk computer printer wifi | support request problem software" },
  { id: "access", name: "Access request", about: "System, level and approval", group: "IT and operations", icon: "access", words: "access permission | request system account login" },
  { id: "equipment", name: "Equipment request", about: "What is needed, and by when", group: "IT and operations", icon: "laptop", words: "equipment laptop hardware monitor | request office need" },
  { id: "change", name: "Change request", about: "Reason, risk and how to undo it", group: "IT and operations", icon: "settings", words: "change rollback | request system it" },
  { id: "returns", name: "Equipment return", about: "Items, condition and date", group: "IT and operations", icon: "bag", words: "asset | return equipment laptop offboarding" },
  { id: "maintenance", name: "Maintenance request", about: "Place, problem and urgency", group: "IT and operations", icon: "settings", words: "maintenance repair facility facilities plumbing electrical | request building fix" },
  { id: "room", name: "Meeting room booking", about: "Date, time and what is needed", group: "IT and operations", icon: "date", words: "room | meeting book booking reserve office" },
  { id: "inspection", name: "Inspection checklist", about: "Pass or fail for each area", group: "IT and operations", icon: "agreement", words: "inspection checklist audit | safety check site" },
  { id: "status", name: "Status report", about: "Progress, next steps and blockers", group: "IT and operations", icon: "scale", words: "status standup progress | report daily weekly project update" },
  { id: "retrospective", name: "Project retrospective", about: "What went well and what to change", group: "IT and operations", icon: "chat", words: "retrospective retro postmortem | project team sprint lesson" },
  { id: "request", name: "Project request", about: "Problem, result and priority", group: "IT and operations", icon: "section", words: "project intake | request new team priority" },

  { id: "expense", name: "Expense claim", about: "Amount, category and receipt", group: "Finance", icon: "coin", words: "expense reimbursement receipt | claim travel cost" },
  { id: "purchase", name: "Purchase request", about: "Item, supplier and approval", group: "Finance", icon: "bag", words: "purchase procurement requisition | request buy order supplier" },
  { id: "vendor", name: "Vendor registration", about: "Company, tax and contact details", group: "Finance", icon: "briefcase", words: "vendor supplier | registration register onboarding" },
  { id: "invoice", name: "Invoice request", about: "Billing details and amount", group: "Finance", icon: "file", words: "invoice billing | request payment bill" },
  { id: "budget", name: "Budget request", about: "Amount, purpose and result", group: "Finance", icon: "coin", words: "budget | request money finance funding" },

  { id: "incident", name: "Incident report", about: "What happened, where and who was hurt", group: "Legal and safety", icon: "shield", words: "incident accident injury | report safety near miss" },
  { id: "security", name: "Security incident report", about: "Systems affected and what was seen", group: "Legal and safety", icon: "shield", words: "security phishing breach hacked cyber | incident report it" },
  { id: "privacy", name: "Personal data request", about: "Copy, correct or delete data", group: "Legal and safety", icon: "shield", words: "privacy gdpr dpdp personaldata | data request delete" },
  { id: "policy", name: "Policy acknowledgement", about: "Confirm that a policy was read", group: "Legal and safety", icon: "agreement", words: "policy acknowledgement acknowledgment handbook | read confirm employee" },
  { id: "photo", name: "Photo and video consent", about: "Where pictures may be used", group: "Legal and safety", icon: "image", words: "photo photography release | consent video permission media" },
  { id: "conflict", name: "Conflict of interest declaration", about: "Relationships and their effect", group: "Legal and safety", icon: "agreement", words: "conflict declaration disclosure | interest declare" },
  { id: "wrongdoing", name: "Report wrongdoing", about: "What happened, without a name if wanted", group: "Legal and safety", icon: "shield", words: "whistleblower whistleblowing wrongdoing fraud corruption | report anonymous" },
  { id: "waiver", name: "Activity waiver", about: "Risks, health and emergency contact", group: "Legal and safety", icon: "agreement", words: "waiver liability | activity risk release sport" },
  { id: "contract", name: "Contract review request", about: "Document, parties and deadline", group: "Legal and safety", icon: "file", words: "contract nda legal agreement | review request" },

  { id: "patient", name: "Patient registration", about: "Contact, health and emergency details", group: "Health", icon: "medical", words: "patient clinic hospital medical intake | registration health doctor" },
  { id: "carefeedback", name: "Patient feedback", about: "Waiting time, staff and advice", group: "Health", icon: "heart", words: "patient | feedback visit clinic hospital doctor" },
  { id: "wellness", name: "Wellness check-in", about: "Energy, sleep and support", group: "Health", icon: "heart", words: "wellness wellbeing mentalhealth | health mood stress employee" },

  { id: "membership", name: "Membership application", about: "Contact details and type", group: "Community", icon: "people", words: "membership member club association | application join" },
  { id: "donation", name: "Donation pledge", about: "Amount, frequency and message", group: "Community", icon: "heart", words: "donation donate donor pledge fundraising fundraiser charity | money give" },
  { id: "petition", name: "Petition", about: "Signatures and reasons", group: "Community", icon: "paragraph", words: "petition signature campaign | sign support" },
  { id: "adoption", name: "Pet adoption application", about: "Home, experience and care", group: "Community", icon: "heart", words: "adoption adopt pet dog cat | application animal" },
  { id: "mentee", name: "Mentorship request", about: "Goals and how often to meet", group: "Community", icon: "bulb", words: "mentee | mentor mentorship find request career" },
  { id: "contributor", name: "Contributor application", about: "GitHub profile and interests", group: "Community", icon: "github", words: "contributor opensource maintainer | contribute code application" },

  { id: "rental", name: "Rental application", about: "Income, move-in date and references", group: "Property and travel", icon: "home", words: "rental rent lease landlord | application apartment flat house tenant" },
  { id: "viewing", name: "Property viewing", about: "Property, date and time", group: "Property and travel", icon: "home", words: "viewing property realestate | house visit book flat tour" },
  { id: "tenant", name: "Tenant repair report", about: "Address, problem and access", group: "Property and travel", icon: "settings", words: "tenant | repair maintenance landlord flat report" },
  { id: "trip", name: "Trip registration", about: "Room, health needs and contacts", group: "Property and travel", icon: "share", words: "trip tour retreat excursion outing | registration register travel signup" },
  { id: "stay", name: "Hotel guest feedback", about: "Check-in, room and food", group: "Property and travel", icon: "star", words: "hotel hospitality resort | guest stay feedback room" },
  { id: "vehicle", name: "Vehicle booking", about: "Dates, purpose and driver", group: "Property and travel", icon: "date", words: "vehicle car van fleet | booking book pickup drive" },

  { id: "blank", name: "Blank form", about: "Nothing in it. Add your own questions", group: "Start from nothing", icon: "add", words: "blank untitled empty scratch" },
] as const satisfies readonly Entry[];

export type TemplateId = (typeof TEMPLATE_LIST)[number]["id"];
export type TemplateEntry = Entry & { id: TemplateId };

const ENTRIES: readonly TemplateEntry[] = TEMPLATE_LIST;
export const BLANK = ENTRIES.find((entry) => entry.id === "blank")!;

const IGNORED = new Set("a an the for of to in on at by with and or my our we me i is need want make create build new form forms please people who from".split(" "));

/** Lower-case words, with "sign up", "check-in" and similar written as one word and a plural "s" removed. */
function wordsOf(text: string): string[] {
  return text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f'’]/g, "")
    .replace(/\b(sign|check)[\s-]*(in|up)(?![a-z])/g, "$1$2")
    .replace(/\b(wait|help|meet|work|web|t|live|early|pre)[\s-]+(list|desk|up|shop|inar|shirt|stream|access|register|launch)(?=s?(?![a-z]))/g, "$1$2")
    .replace(/\b(time|open|white|new|self|real|field|personal|mental)[\s-]+(off|source|paper|hire|review|estate|trip|data|health)(?![a-z])/g, "$1$2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => (word.length > 3 && /[^s]s$/.test(word) ? word.slice(0, -1) : word));
}

/** How many letters to add, drop, change or swap to turn one word into the other. */
function distance(a: string, b: string) {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  }
  return rows[a.length][b.length];
}

/** 1 for the same word, less for one that is still being typed or is misspelled, 0 for a different word. */
function likeness(typed: string, word: string, unfinished: boolean, spelled: boolean) {
  if (typed === word) return 1;
  if (unfinished && typed.length > 1 && word.startsWith(typed)) return 0.8;
  if (spelled) return 0;
  const allowed = typed.length >= 9 ? 2 : typed.length >= 5 ? 1 : 0;
  return allowed && Math.abs(typed.length - word.length) <= allowed && typed[0] === word[0] && distance(typed, word) <= allowed ? 0.7 : 0;
}

/** Words that say someone wants opinions, and the forms that collect them. "Students rate the course" is feedback, not a registration. */
const OPINION = new Set(["rate", "rating", "survey", "feedback", "opinion"]);
const collectsOpinions = (entry: Entry) => entry.group === "Feedback" || entry.id === "classfeedback" || entry.id === "carefeedback";

const INDEX = ENTRIES.map((entry) => {
  const [main, hints = ""] = entry.words.split("|");
  // "Feedback on our hackathon" is a feedback form, so what a form is for counts a little more than its topic.
  const weight = entry.topic ? 2.5 : 3;
  return { entry, name: wordsOf(entry.name).filter((word) => !IGNORED.has(word)), words: [...wordsOf(main).map((word) => ({ word, weight })), ...wordsOf(hints).map((word) => ({ word, weight: 1 }))] };
});

/** Words that are spelled right, so "leave" is never taken for "lease". */
const SPELLED = new Set(INDEX.flatMap(({ words }) => words.map(({ word }) => word)));

/** Splits "a meetup form, ask for a phone number" into what the form is and what it should ask. */
export function splitRequest(text: string): { about: string; asks: string } {
  const cue = /\b(?:with|collect(?:s|ing)?|ask(?:s|ing)?|includ(?:e|es|ing)|gather(?:s|ing)?|record(?:s|ing)?|captur(?:e|es|ing)|fields?|questions?)\b|:/i.exec(text);
  if (cue) return { about: text.slice(0, cue.index), asks: text.slice(cue.index) };
  return { about: text, asks: text.split(",").length > 2 ? text : "" };
}

/** The templates that fit a description, best first. Runs in the browser and calls nothing. */
export function matchTemplates(text: string, limit = 5): TemplateEntry[] {
  const all = wordsOf(text);
  const unfinished = /[\p{L}\p{N}]$/u.test(text) ? all.at(-1) : undefined;
  const typed = [...new Set(all)].filter((word) => !IGNORED.has(word));
  // "A meetup, ask for a resume" is a meetup form, so what comes first counts most.
  const first = new Set(wordsOf(splitRequest(text).about));
  const scored = INDEX.map(({ entry, name, words }) => {
    let score = name.every((word) => typed.includes(word)) ? 4 : 0;
    let sure = score > 0 || typed.length < 3;
    if (unfinished && name[0] !== unfinished && name[0]?.startsWith(unfinished)) score += 1;
    for (const t of typed) {
      let best = 0;
      for (const { word, weight } of words) {
        // While a word is still being typed, its topic can't be judged yet.
        const fit = (weight > 1 && t === unfinished && t !== word ? 3 : weight) * likeness(t, word, t === unfinished, SPELLED.has(t));
        if (fit > best) best = fit;
        if (fit > 1) sure = true;
      }
      score += first.has(t) ? best : best * 0.35;
    }
    if (score > 0 && collectsOpinions(entry) && typed.some((word) => OPINION.has(word))) score += 1.5;
    return { entry, score: sure || score >= 2 ? score : 0 };
  })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);
  return scored
    .filter(({ score }) => score >= scored[0].score * 0.35)
    .slice(0, limit)
    .map(({ entry }) => entry);
}

const SMALL = new Set("which what when where why how they them their his her your you it this that these those be are was will would can could should do does have has any all some about from into next last one two if so also just say tell ask let get give know think very more each every someone everyone anyone please simple short quick".split(" "));

const nameOf = (entry: TemplateEntry) => INDEX.find((row) => row.entry === entry)!.name;

/** Whether a description has every word of a template's name, as "a job application for an engineer" has. */
export function isNamed(text: string, entry: TemplateEntry): boolean {
  const typed = wordsOf(text);
  return nameOf(entry).every((word) => typed.includes(word));
}

/** Whether it has at least one word of the name, as "Rust Night meetup" has for the community meetup. */
export function sharesName(text: string, entry: TemplateEntry): boolean {
  const typed = wordsOf(text);
  return nameOf(entry).some((word) => typed.includes(word));
}

/** The words of a description that a template has nothing to do with, and how many words count at all. */
export function leftOver(text: string, entry: TemplateEntry | undefined): { words: number; missing: string[] } {
  const typed = [...new Set(wordsOf(text))].filter((word) => !IGNORED.has(word) && !SMALL.has(word) && !/^\d+$/.test(word));
  const known = entry ? new Set([...INDEX.find((row) => row.entry === entry)!.words.map(({ word }) => word), ...wordsOf(`${entry.name} ${entry.about}`)]) : new Set<string>();
  return { words: typed.length, missing: typed.filter((word) => ![...known].some((other) => likeness(word, other, false, SPELLED.has(word)) > 0)) };
}

/** The rest of the best template's name, if what was typed is the start of it. */
export function completion(text: string, best: TemplateEntry | undefined): string {
  return best && text.trim().length > 1 && best.name.toLowerCase().startsWith(text.toLowerCase()) ? best.name.slice(text.length) : "";
}
