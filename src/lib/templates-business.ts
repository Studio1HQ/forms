import { agree, colleague, day, email, f, form, grid, half, link, long, many, names, num, optional, part, person, phone, pick, scale, short, stars, time, when, type Template } from "./template-parts";

const YES = ["Yes", "No"];
const URGENCY = ["It can wait", "This week", "Today", "Work has stopped"];
const REPLY: [string, string] = ["We have your request", "We'll reply by email."];
const RECEIVED: [string, string] = ["We have your application", "We'll email you about the next steps."];
const BUDGET = ["Not decided yet", "Under ₹50,000", "₹50,000 to ₹2,00,000", "Over ₹2,00,000"];
const AGREE = ["Disagree", "Neutral", "Agree"];

/** Forms that companies use every day. TEMPLATES in templates.ts adds them to the others. */
export const BUSINESS = {
  // Events
  conference: form("Register for the conference", "Choose your ticket and the sessions you want to attend.", "Register", ["You're registered", "We'll email you the programme."], [
    part("About you"), ...person(), short("Company", half), short("Job title", half),
    part("Your ticket"), pick("Ticket type", ["Standard", "Student", "Speaker", "Group"]), many("Which days will you attend?", ["Day 1", "Day 2", "Day 3"]),
    many("Which tracks interest you?", ["Engineering", "Design", "Product", "Business"], optional), pick("Dietary requirements", ["None", "Vegetarian", "Vegan", "Gluten-free", "Other"]),
    agree("I agree to follow the code of conduct"),
  ]),
  exhibitor: form("Request a booth", "Tell us about your company and the space you need.", "Send request", REPLY, [
    short("Company"), ...person(), phone(), link("Company website", optional), pick("Booth size", ["Table", "Small booth", "Large booth"]), long("What will you show?"),
    many("What do you need?", ["Power", "Screen", "Wi-Fi", "Storage"], optional), num("How many people will staff the booth?"),
  ]),
  travel: form("Share your travel details", "We'll use these to plan your journey and stay.", "Send details", ["We have your details", "We'll email you your bookings."], [
    ...person(), phone({}), short("Departure city"), day("Arrival date", half), day("Return date", half), pick("Do you need a hotel?", YES), pick("Do you need a visa letter?", YES),
    long("Anything we should know about your trip?", optional),
  ]),
  award: form("Nominate someone for an award", "Tell us who deserves it, and why.", "Send nomination", "We have your nomination", [
    part("Your nominee"), short("Nominee's name"), short("Nominee's company or team", optional), pick("Award category", ["Innovation", "Leadership", "Community", "Rising star"]), long("What did they achieve?"), link("Link to their work", optional),
    part("About you"), f("short_text", "name", "Your name"), email("Your email"), short("How do you know them?"),
  ]),
  contest: form("Enter the contest", "", "Enter", ["You're entered", "We'll email the winners."], [
    ...person(), short("Title of your entry"), long("Describe your entry"), link("Link to your entry"), agree("This is my own work"), agree("I agree to the contest rules"),
  ]),
  press: form("Request a press pass", "", "Request pass", REPLY, [...person(), phone(), short("Publication"), pick("Your role", ["Reporter", "Photographer", "Video crew", "Editor", "Creator"]), link("Link to recent work"), many("What would you like?", ["Interviews", "Photo access", "Press kit"], optional)]),
  project: form("Submit your hackathon project", "One person submits for the whole team.", "Submit project", ["Your project is in", "Good luck."], [
    part("Your team"), short("Team name"), long("Team members"), email("Contact email"),
    part("Your project"), short("Project name"), pick("Track", ["Open track", "AI", "Web", "Social impact"]), long("What does it do?"), long("How did you build it?"), link("Code repository"), link("Demo video"), link("Live link", optional),
    agree("We built this during the hackathon"),
  ]),
  scorecard: form("Score a project", "Score each project on its own, from 1 to 5.", "Send scores", "We have your scores", [
    short("Judge's name"), short("Project name"), scale("Idea", "Weak", "Excellent"), scale("Technical quality", "Weak", "Excellent"), scale("Design", "Weak", "Excellent"), scale("Presentation", "Weak", "Excellent"), long("Comments for the team", optional),
  ]),
  tournament: form("Register for the tournament", "", "Register", ["You're registered", "We'll email you the schedule."], [
    ...person(), phone({}), short("Team name", optional), pick("Category", ["Beginner", "Intermediate", "Advanced"]), num("Age"), short("Emergency contact's name", half), f("phone", "emergency_phone", "Emergency contact's phone", half), agree("I take part at my own risk"),
  ]),
  planning: form("Plan an event with us", "", "Send request", REPLY, [
    ...person(), pick("Type of event", ["Conference", "Meetup", "Workshop", "Party", "Something else"]), day("Preferred date", half), num("Expected guests", half), pick("Budget", BUDGET), many("What do you need?", ["Venue", "Catering", "Sound and video", "Photography", "Registration"]), long("Tell us about the event"),
  ]),

  // Submissions
  article: form("Submit an article", "", "Submit article", ["We have your article", "We'll email you once we have read it."], [part("Your article"), short("Article title"), pick("Topic", ["Engineering", "Design", "Product", "Business", "Community"]), long("Summary"), link("Link to the draft"), part("About you"), ...person(), long("Short biography"), link("Profile link", optional), agree("This is my own work and hasn't been published")]),
  paper: form("Submit a paper", "", "Submit paper", ["We have your paper", "We'll email you once it has been reviewed."], [part("Your paper"), short("Paper title"), long("Abstract"), short("Keywords"), pick("Type", ["Full paper", "Short paper", "Poster"]), link("Link to the paper"), part("Authors"), f("short_text", "name", "Corresponding author"), email(), short("University or organisation"), long("Other authors", optional), agree("Every author agreed to this submission")]),
  pitch: form("Pitch your startup", "", "Send pitch", RECEIVED, [part("Your startup"), short("Startup name"), link("Website", optional), short("What do you do, in one sentence?"), pick("Stage", ["Idea", "Prototype", "First customers", "Growing"]), part("The business"), long("What problem do you solve?"), long("Who are your customers?"), long("What progress have you made?"), link("Link to your pitch deck"), part("Contact"), ...person(), phone({}), short("City and country")]),
  app: form("List your app", "", "Submit app", ["We have your app", "We'll email you once it is listed."], [short("App name"), link("App link"), pick("Category", ["Developer tools", "Design", "Productivity", "Marketing", "Education", "Other"]), long("What does it do?"), pick("Price", ["Free", "Free and paid", "Paid"]), link("Link to the logo", optional), f("short_text", "name", "Your name"), email()]),
  artwork: form("Submit your work", "", "Submit work", ["We have your work", "We'll email you about the next steps."], [...person(), short("Title of the work"), pick("Type of work", ["Art", "Photo", "Film", "Music", "Writing"]), long("Tell us about it"), link("Link to the work"), num("Year it was made", optional), agree("This is my own work"), agree("You may show it with my name")]),
  hosting: form("Host an event with us", "Bring people together in your city, college or online.", "Apply to host", RECEIVED, [part("About you"), ...person(), phone({}), short("Community, college or company", optional), pick("Have you hosted events before?", YES), part("Your event"), short("Event name"), pick("Format", ["Meetup", "Workshop", "Hackathon", "Talk", "Online event"]), short("City or venue"), day("Preferred date", half), num("Expected guests", half), long("What will happen at the event?"), many("What support do you need?", ["Speakers", "Venue", "Budget", "Swag", "Promotion"], optional)]),
  listing: form("Add your event to our calendar", "", "Submit event", ["We have your event", "We'll email you once it is listed."], [short("Event name"), day("Date", half), time("Start time", half), short("Venue or online link"), pick("Type of event", ["Conference", "Meetup", "Workshop", "Hackathon", "Webinar"]), long("Description"), link("Registration link"), pick("Price", ["Free", "Paid"]), f("short_text", "name", "Organiser's name"), email()]),
  resource: form("Share a resource", "", "Submit", "Thanks for sharing", [short("Title"), link("Link"), pick("Type", ["Article", "Video", "Course", "Tool", "Book"]), long("Why is it useful?"), f("short_text", "name", "Your name", optional), f("email", "email", "Email", optional)]),

  // Marketing
  beta: form("Test our product early", "Help us find what works and what doesn't.", "Apply to test", RECEIVED, [...person(), pick("Which device will you use?", ["Windows", "Mac", "iPhone", "Android", "Linux"]), pick("How often can you test?", ["Every day", "Once a week", "Once a month"]), long("What do you hope to use it for?"), agree("I understand that early versions can have faults")]),
  testimonial: form("Tell people what you think", "Share how you use our product, in your own words.", "Send", "Thanks for your words", [...names(), email(), short("Company", half), short("Job title", half), stars("Overall rating"), long("What changed after you started using it?"), agree("You may publish my name and words")]),
  referral: form("Refer a friend", "", "Send referral", "Thanks for the referral", [part("About you"), f("short_text", "name", "Your name"), email("Your email"), part("Your friend"), short("Friend's name"), f("email", "friend_email", "Friend's email"), long("Why would it suit them?", optional), agree("My friend agreed that I share these details")]),
  affiliate: form("Join our affiliate programme", "", "Apply", RECEIVED, [...person(), link("Website or main channel"), pick("Monthly audience", ["Under 1,000", "1,000 to 10,000", "10,000 to 100,000", "Over 100,000"]), many("How will you promote us?", ["Blog", "Video", "Social media", "Email", "Paid ads"]), agree("I agree to the programme terms")]),
  creator: form("Work with us as a creator", "", "Send", RECEIVED, [...person(), many("Where do you publish?", ["YouTube", "Instagram", "LinkedIn", "X", "TikTok", "Blog"]), link("Link to your main channel"), num("Number of followers"), long("What would you like to make with us?"), short("Your usual rate", optional)]),
  giveaway: form("Enter the giveaway", "", "Enter", ["You're entered", "We'll email the winner."], [...person(), short("City and country"), pick("How did you hear about it?", ["Social media", "A friend", "Our newsletter", "Somewhere else"]), agree("I agree to the giveaway rules")]),
  download: form("Get the guide", "Tell us where to send it.", "Get the guide", ["Thanks", "We'll send it to your email address."], [...names(), email("Work email"), short("Company", half), short("Job title", half), pick("Company size", ["1 to 10", "11 to 50", "51 to 200", "201 to 1,000", "Over 1,000"])]),

  // Feedback and research
  market: form("Help us understand your needs", "There are no right or wrong answers.", "Send answers", "Thanks for your answers", [
    pick("Age group", ["Under 18", "18 to 24", "25 to 34", "35 to 44", "45 to 54", "55 or over"]), pick("How often do you buy products like this?", ["Weekly", "Monthly", "A few times a year", "Never"]), many("What matters most when you choose?", ["Price", "Quality", "Brand", "Reviews", "Delivery time"]),
    pick("How much would you pay?", ["Under ₹500", "₹500 to ₹2,000", "₹2,000 to ₹10,000", "Over ₹10,000"]), long("What is missing from what you use today?", optional),
  ]),
  fit: form("How would you feel without our product?", "", "Send answers", "Thanks for your answers", [
    pick("How would you feel if you could no longer use it?", ["Very disappointed", "Somewhat disappointed", "Not disappointed"]), long("What kind of person gets the most from it?"), long("What is the main benefit for you?"), long("How can we improve it?"), f("email", "email", "Email, if we may ask more", optional),
  ]),
  usability: form("How was the test?", "", "Send", "Thanks for testing", [
    short("What were you asked to do?"), pick("Did you finish it?", ["Yes, easily", "Yes, with difficulty", "No"]), scale("How easy was it?", "Very hard", "Very easy"),
    grid("How much do you agree?", ["I knew where to start", "The words were clear", "I would use this again"], AGREE), long("Where did you get stuck?", optional),
  ]),
  interview: form("Talk to our research team", "We'd like to hear how you work. A call takes about 30 minutes.", "Sign up", ["Thanks for signing up", "We'll email you to agree a time."], [...person(), short("Job title"), long("Which tools do you use today?"), many("When can you talk?", ["Weekday mornings", "Weekday afternoons", "Weekday evenings", "Weekends"]), pick("May we record the call?", YES)]),
  website: form("How is our website?", "", "Send", "Thanks for your feedback", [pick("Why did you visit?", ["To learn about a product", "To buy something", "To get help", "Something else"]), pick("Did you find what you needed?", ["Yes", "Partly", "No"]), stars("How would you rate the website?"), long("What should we improve?", optional)]),
  training: form("How was the training?", "", "Send feedback", "Thanks for your feedback", [
    short("Which training did you attend?"), stars("Overall rating"), grid("How much do you agree?", ["The content was useful", "The trainer was clear", "The pace was right"], AGREE), long("What will you use at work?"), long("What should we change?", optional),
  ]),
  brand: form("What do you know about us?", "", "Send answers", "Thanks for your answers", [pick("Had you heard of us before today?", YES), pick("Where did you first hear of us?", ["Search", "Social media", "A friend", "An event", "News"], when("had_you_heard_of_us_before_today", "Yes")), long("Which three words describe us?"), scale("How much do you trust us?", "Not at all", "Completely")]),
  cancel: form("Why are you leaving?", "Your answers help us improve.", "Send", "Thanks for telling us", [f("email", "email", "Email on your account"), pick("Main reason", ["It costs too much", "Something is missing", "I don't use it enough", "I chose another product", "Support was poor", "Something else"]), long("What could we have done better?"), pick("Would you come back?", ["Yes", "Maybe", "No"])]),

  // Hiring
  candidate: form("Score a candidate", "Fill this in soon after the interview.", "Send scorecard", "We have your scorecard", [
    short("Candidate's name", half), short("Position", half), short("Interviewer", half), day("Interview date", half),
    grid("Rate each skill", ["Technical skill", "Problem solving", "Communication", "Teamwork"], ["Below", "Meets", "Exceeds"]), long("Strengths"), long("Concerns", optional), pick("Would you hire them?", ["Yes", "Not sure", "No"]),
  ]),
  staffreferral: form("Refer someone for a job", "", "Send referral", "Thanks for the referral", [part("About you"), f("short_text", "name", "Your name"), email("Work email"), part("Your candidate"), short("Candidate's name"), f("email", "candidate_email", "Candidate's email"), short("Position"), link("Resume or profile link"), long("Why are they a good fit?"), agree("They agreed that I share their details")]),
  reference: form("Give a reference", "", "Send reference", "Thanks for the reference", [short("Candidate's name"), f("short_text", "name", "Your name", half), short("Your job title", half), email("Your email"), pick("How did you work together?", ["I managed them", "We were colleagues", "They managed me", "They were a client"]), grid("Rate each area", ["Quality of work", "Reliability", "Teamwork"], ["Poor", "Good", "Excellent"]), pick("Would you work with them again?", YES), long("Anything else we should know?", optional)]),
  freelancer: form("Join our freelancer network", "", "Apply", RECEIVED, [...person(), pick("Main skill", ["Engineering", "Design", "Writing", "Video", "Marketing"]), link("Portfolio"), short("Hourly or daily rate"), pick("Availability", ["Full time", "Part time", "Weekends"]), short("Time zone"), long("Describe a recent project")]),

  // People
  leave: form("Request time off", "", "Send request", REPLY, [...colleague(), pick("Type of leave", ["Holiday", "Sick leave", "Parental leave", "Unpaid leave", "Other"]), day("First day off", half), day("Last day off", half), short("Who will cover for you?", optional), long("Notes for your manager", optional)]),
  onboarding: form("Welcome to the team", "We need these details before your first day.", "Send details", "Thanks, and welcome", [
    part("About you"), ...names(), email("Personal email"), phone({}), long("Home address"),
    part("Your job"), short("Job title", half), day("Start date", half), pick("Laptop", ["Mac", "Windows", "Linux"]), pick("T-shirt size", ["XS", "S", "M", "L", "XL", "XXL"], optional),
    part("Emergency contact"), short("Contact's name", half), f("phone", "contact_phone", "Contact's phone", half), short("How are they related to you?"),
  ]),
  exit: form("Before you go", "Your answers help us make this a better place to work.", "Send answers", "Thank you, and good luck", [f("short_text", "name", "Name", half), short("Department", half), day("Last working day"), pick("Main reason for leaving", ["A new job", "Pay", "Growth", "Management", "Personal reasons", "Something else"]), grid("How satisfied were you?", ["Pay and benefits", "Management", "Growth", "Work-life balance"], ["Not satisfied", "Neutral", "Satisfied"]), long("What did you like most?"), long("What should we change?"), pick("Would you recommend working here?", ["Yes", "Maybe", "No"])]),
  review: form("Review your year", "", "Send review", "We have your review", [f("short_text", "name", "Name", half), short("Manager", half), long("What are you most proud of?"), long("Which goals did you miss, and why?"), grid("Rate yourself", ["Quality of work", "Teamwork", "Initiative", "Communication"], ["Needs work", "Good", "Excellent"]), long("What are your goals for next year?"), long("What support do you need?", optional)]),
  learning: form("Request training", "", "Send request", REPLY, [...colleague(), short("Course or conference"), link("Link", optional), num("Cost"), day("Start date"), long("How will it help your work?")]),
  remote: form("Request remote work", "", "Send request", REPLY, [...colleague(), pick("What are you asking for?", ["Some days each week", "Fully remote", "For a limited time"]), day("Start date", half), day("End date", { ...half, ...optional }), short("Where will you work from?"), long("Why are you asking?")]),
  timesheet: form("Send your timesheet", "", "Send timesheet", "We have your timesheet", [f("short_text", "name", "Name", half), day("Week ending", half), short("Project or client"), num("Regular hours", half), num("Overtime hours", { ...half, ...optional }), long("What did you work on?"), agree("These hours are correct")]),
  recognition: form("Thank a colleague", "", "Send thanks", "Thanks for sharing", [short("Your colleague's name"), pick("What did they show?", ["Teamwork", "Leadership", "Creativity", "Going further"]), long("What did they do?"), f("short_text", "name", "Your name", optional), pick("May we share this with the company?", YES)]),
  suggestion: form("Share a suggestion", "You don't have to give your name.", "Send suggestion", "Thanks for the suggestion", [pick("What is it about?", ["Workplace", "Process", "Product", "People", "Something else"]), long("What do you suggest?"), long("What would it improve?"), f("short_text", "name", "Name", optional)]),
  concern: form("Raise a workplace concern", "Share only what you are comfortable sharing.", "Send", ["We have your report", ""], [pick("What is it about?", ["Behaviour", "Discrimination", "Safety", "Pay or hours", "Something else"]), long("What happened?"), day("When did it happen?", optional), long("Who else was involved or saw it?", optional), pick("Do you want us to contact you?", YES), f("email", "email", "Email", when("do_you_want_us_to_contact_you", "Yes"))]),

  // IT and operations
  ithelp: form("Get IT help", "", "Send request", REPLY, [...colleague(), pick("What do you need help with?", ["Computer", "Software", "Email", "Network or Wi-Fi", "Printer", "Something else"]), pick("How urgent is it?", URGENCY), long("What happened?"), short("Computer or asset number", optional)]),
  access: form("Request access", "", "Send request", REPLY, [...colleague(), short("Which system do you need?"), pick("Access level", ["Read only", "Can edit", "Administrator"]), long("Why do you need it?"), day("Needed until", optional), short("Manager who approved it")]),
  equipment: form("Request equipment", "", "Send request", REPLY, [...colleague(), many("What do you need?", ["Laptop", "Monitor", "Keyboard and mouse", "Headset", "Phone", "Chair"]), day("Needed by"), long("Why do you need it?"), long("Delivery address", optional)]),
  change: form("Request a change", "", "Send request", REPLY, [...colleague(), short("What should change?"), long("Why is it needed?"), pick("Risk", ["Low", "Medium", "High"]), long("Who or what does it affect?"), day("Planned date"), long("How can it be undone?")]),
  returns: form("Return company equipment", "", "Send", "We have your details", [...colleague(), many("What are you returning?", ["Laptop", "Monitor", "Phone", "Access card", "Other"]), short("Asset numbers", optional), pick("Condition", ["Good", "Worn", "Damaged"]), day("Return date"), long("Notes", optional)]),
  maintenance: form("Request maintenance", "", "Send request", REPLY, [f("short_text", "name", "Name"), email(), short("Building and room"), pick("What needs fixing?", ["Electrical", "Plumbing", "Heating or cooling", "Furniture", "Cleaning", "Something else"]), pick("How urgent is it?", URGENCY), long("Describe the problem")]),
  room: form("Book a meeting room", "", "Request room", ["We have your request", "We'll email you to confirm the room."], [f("short_text", "name", "Name"), email(), day("Date"), time("Start time", half), time("End time", half), num("Number of people"), many("What do you need?", ["Screen", "Video call", "Whiteboard", "Catering"], optional), short("What is the meeting about?")]),
  inspection: form("Complete an inspection", "", "Send report", "We have your report", [short("Inspector", half), day("Inspection date", half), short("Location"), grid("Check each area", ["Entrances and exits", "Fire equipment", "Electrical", "Cleanliness", "Signs"], ["Pass", "Needs work", "Fail"]), long("Problems found", optional), long("Action needed", optional), agree("I checked every area myself")]),
  status: form("Send a status report", "", "Send report", "We have your report", [f("short_text", "name", "Name", half), day("Date", half), short("Project"), pick("Status", ["On track", "At risk", "Late"]), long("What did you finish?"), long("What is next?"), long("What is blocking you?", optional)]),
  retrospective: form("Look back at the project", "", "Send answers", "Thanks for your answers", [short("Project"), long("What went well?"), long("What went badly?"), long("What should we do differently next time?"), scale("How well did the team work together?", "Badly", "Very well"), f("short_text", "name", "Name", optional)]),
  request: form("Request a project", "", "Send request", REPLY, [...colleague(), short("Project name"), long("What problem does it solve?"), long("What should be delivered?"), pick("Priority", ["Low", "Medium", "High"]), day("Needed by"), short("Budget", optional)]),

  // Sales and service
  demo: form("Book a demo", "Tell us a little about your team, and we'll show you what fits.", "Request demo", ["We have your request", "We'll email you to agree a time."], [...names(), email("Work email"), phone(), short("Company", half), short("Job title", half), pick("Company size", ["1 to 10", "11 to 50", "51 to 200", "201 to 1,000", "Over 1,000"]), long("What would you like to see?"), day("Preferred date", optional)]),
  lead: form("Talk to sales", "", "Contact sales", REPLY, [...names(), email("Work email"), phone(), short("Company"), pick("Company size", ["1 to 10", "11 to 50", "51 to 200", "201 to 1,000", "Over 1,000"]), pick("When do you want to start?", ["Now", "In 1 to 3 months", "Later this year", "Just looking"]), pick("Budget", BUDGET), long("What do you need?")]),
  reseller: form("Become a reseller", "", "Apply", RECEIVED, [...person(), phone({}), short("Company"), link("Company website"), short("Regions you cover"), pick("Years in business", ["Less than 1", "1 to 3", "4 to 10", "Over 10"]), long("Which products do you sell today?"), long("Why do you want to work with us?")]),
  client: form("Start working with us", "These details help us begin.", "Send details", ["We have your details", "We'll email you about the first meeting."], [
    part("Your company"), short("Company"), link("Company website", optional), long("What does your company do?"),
    part("Main contact"), ...person(), phone({}),
    part("The project"), long("What do you want to achieve?"), day("Preferred start date"), f("email", "billing_email", "Email for invoices"), long("Which tools and accounts do we need?", optional),
  ]),
  creative: form("Send a design brief", "", "Send brief", ["We have your brief", "We'll email you about the next steps."], [...person(), short("Project name"), pick("What do you need?", ["Logo", "Website", "Social media", "Print", "Video", "Something else"]), long("Who is it for?"), long("What should it say?"), link("Link to examples you like", optional), day("Needed by"), pick("Budget", BUDGET)]),
  callback: form("Request a call", "", "Request call", ["We have your request", "We'll call you."], [f("short_text", "name", "Name"), phone({}), day("Preferred date", half), time("Preferred time", half), long("What is it about?")]),
  refund: form("Return an item", "", "Send request", REPLY, [f("short_text", "name", "Name"), email(), short("Order number"), short("Which item?"), pick("Why are you returning it?", ["It's damaged", "It's the wrong item", "It doesn't fit", "I changed my mind", "Something else"]), pick("What would you like?", ["Refund", "Exchange", "Store credit"]), long("More details", optional)]),
  warranty: form("Make a warranty claim", "", "Send claim", REPLY, [f("short_text", "name", "Name"), email(), phone(), short("Product", half), short("Serial number", half), day("Purchase date"), short("Where did you buy it?"), long("What is wrong with it?"), link("Link to the receipt or photos", optional)]),
  catering: form("Order catering", "", "Send order", ["We have your order", "We'll email you to confirm."], [f("short_text", "name", "Name"), email(), phone({}), day("Event date", half), time("Serving time", half), num("Number of guests"), long("Delivery address"), many("Dietary requirements", ["Vegetarian", "Vegan", "Gluten-free", "Halal", "Jain"], optional), long("What would you like us to serve?")]),
  table: form("Reserve a table", "", "Reserve", ["We have your request", "We'll confirm your table."], [f("short_text", "name", "Name"), phone({}), day("Date", half), time("Time", half), num("Number of people"), pick("Seating", ["No preference", "Inside", "Outside"]), long("Allergies or special requests", optional)]),
  complaint: form("Make a complaint", "We're sorry something went wrong.", "Send complaint", ["We have your complaint", "We'll reply by email."], [f("short_text", "name", "Name"), email(), short("Order or account number", optional), day("When did it happen?"), long("What happened?"), long("What would put it right?")]),

  // Finance
  expense: form("Claim an expense", "", "Send claim", "We have your claim", [...colleague(), day("Date of expense", half), num("Amount", half), pick("Category", ["Travel", "Meals", "Hotel", "Software", "Office supplies", "Other"]), long("What was it for?"), link("Link to the receipt"), agree("This was a business expense")]),
  purchase: form("Request a purchase", "", "Send request", REPLY, [...colleague(), short("What do you want to buy?"), short("Supplier"), num("Quantity", half), num("Total cost", half), day("Needed by"), long("Why is it needed?"), short("Manager who approved it")]),
  vendor: form("Register as a vendor", "", "Register", RECEIVED, [
    part("Your company"), short("Legal company name"), short("Registration or tax number"), long("Registered address"), link("Company website", optional),
    part("Main contact"), ...person(), phone({}),
    part("What you supply"), pick("Category", ["Services", "Software", "Hardware", "Office supplies", "Other"]), long("Describe your products or services"), agree("Everything I have written is accurate"),
  ]),
  invoice: form("Request an invoice", "", "Request invoice", REPLY, [short("Company"), f("short_text", "name", "Contact name"), email("Email for the invoice"), long("Billing address"), short("Tax number", optional), short("Order number", optional), num("Amount"), long("What is it for?")]),
  budget: form("Request a budget", "", "Send request", REPLY, [...colleague(), short("What is the budget for?"), num("Amount"), day("Start date", half), day("End date", half), long("How will the money be used?"), long("What result do you expect?")]),

  // Legal and safety
  incident: form("Report an incident", "Report it as soon as you can.", "Send report", "We have your report", [f("short_text", "name", "Your name"), email(), day("Incident date", half), time("Incident time", half), short("Where did it happen?"), pick("What kind of incident?", ["Injury", "Near miss", "Property damage", "Something else"]), pick("Was anyone hurt?", YES), long("What happened?"), long("Who saw it?", optional), long("What was done straight away?", optional)]),
  security: form("Report a security problem", "Don't include passwords or secret keys.", "Send report", "We have your report", [f("short_text", "name", "Your name"), email(), pick("What happened?", ["Suspicious email", "Lost or stolen device", "Someone got into an account", "Data was exposed", "Something else"]), day("When did you notice?"), short("Which systems or accounts?"), pick("Is it still happening?", ["Yes", "No", "Not sure"]), long("Describe what you saw")]),
  privacy: form("Ask about your personal data", "", "Send request", REPLY, [...person(), pick("What would you like us to do?", ["Send me a copy", "Correct it", "Delete it", "Stop using it"]), pick("You are a", ["Customer", "Employee", "Applicant", "Other"]), long("Details that help us find your data"), agree("This request is about my own data")]),
  policy: form("Confirm that you read the policy", "", "Confirm", "Thanks, we have your confirmation", [...colleague(), short("Policy name"), day("Date"), agree("I have read and understood the policy"), agree("I agree to follow it"), long("Questions about the policy", optional)]),
  photo: form("Photo and video permission", "", "Give permission", "Thanks for your permission", [...person(), many("Where may we use them?", ["Website", "Social media", "Print", "Press"]), agree("I allow photos and videos of me to be used as chosen above"), agree("I am 18 or older")]),
  conflict: form("Declare a conflict of interest", "", "Send declaration", "We have your declaration", [...colleague(), pick("Do you have anything to declare?", YES), long("Describe the interest or relationship", when("do_you_have_anything_to_declare", "Yes")), long("How could it affect your work?", { ...optional, ...when("do_you_have_anything_to_declare", "Yes") }), agree("This declaration is complete and true")]),
  wrongdoing: form("Report wrongdoing", "You don't have to give your name.", "Send report", "We have your report", [pick("What is it about?", ["Fraud", "Bribery", "Safety", "Misuse of data", "Something else"]), long("What happened?"), long("Who was involved?", optional), short("When and where?", optional), link("Link to evidence", optional), f("email", "email", "Email, if we may contact you", optional)]),
  waiver: form("Activity waiver", "Read the activity rules before you agree.", "Agree", "Thanks, we have your agreement", [...person(), short("Activity"), day("Activity date"), long("Medical conditions we should know about", optional), short("Emergency contact's name", half), f("phone", "emergency_phone", "Emergency contact's phone", half), agree("I understand the risks and take part by choice")]),
  contract: form("Request a contract review", "", "Send request", REPLY, [...colleague(), pick("Type of contract", ["Sales", "Supplier", "Employment", "Confidentiality agreement", "Other"]), short("Other party"), link("Link to the document"), num("Contract value", optional), day("Needed by"), long("What should we look at?")]),

  // Education
  admission: form("Apply for admission", "", "Send application", RECEIVED, [
    part("The student"), ...names(), day("Date of birth", half), short("Applying for class or programme", half), short("Current or last school"),
    part("Contact"), short("Parent or guardian's name", optional), email(), phone({}), long("Home address"),
    part("More about you"), long("Why do you want to study here?"), link("Link to transcripts", optional), agree("Everything I have written is accurate"),
  ]),
  classfeedback: form("How was the course?", "", "Send feedback", "Thanks for your feedback", [short("Course", half), short("Teacher", half), stars("Overall rating"), grid("How much do you agree?", ["The lessons were clear", "The workload was fair", "I got useful feedback"], AGREE), long("What helped you learn?", optional), long("What should change?", optional)]),
  permission: form("Parent permission", "", "Give permission", "Thanks for your permission", [short("Student's name", half), short("Class", half), short("Activity or trip"), day("Date"), f("short_text", "name", "Parent or guardian's name"), email(), phone({}), long("Allergies or medical needs", optional), agree("My child may take part")]),
  tutor: form("Find a tutor", "", "Send request", REPLY, [short("Student's name"), email(), phone(), short("Subject", half), short("Class or level", half), pick("Where?", ["Online", "In person", "Either"]), many("When?", ["Weekday afternoons", "Weekday evenings", "Weekends"]), long("What does the student need help with?")]),
  alumni: form("Update your alumni details", "", "Send details", "Thanks for staying in touch", [...person(), num("Graduation year", half), short("Degree", half), short("Company", { ...half, ...optional }), short("Job title", { ...half, ...optional }), many("How would you like to help?", ["Mentor students", "Speak at events", "Hire graduates", "Donate"], optional)]),
  study: form("Agree to take part in a study", "Read the study information before you agree.", "Agree", "Thanks for taking part", [...person(), agree("I have read the information about the study"), agree("I take part by choice and can stop at any time"), agree("My answers may be used without my name"), long("Questions for the researchers", optional)]),

  // Health
  patient: form("Register as a patient", "", "Send details", ["We have your details", "We'll contact you about your visit."], [
    part("About you"), ...names(), day("Date of birth"), email(), phone({}), long("Home address"),
    part("Your health"), long("Allergies", optional), long("Current medicines", optional), long("Reason for your visit"),
    part("Emergency contact"), short("Contact's name", half), f("phone", "contact_phone", "Contact's phone", half), agree("You may use these details for my care"),
  ]),
  carefeedback: form("How was your visit?", "", "Send feedback", "Thanks for your feedback", [day("Date of visit"), stars("Overall rating"), grid("How were these?", ["Booking", "Waiting time", "Staff", "Cleanliness"], ["Poor", "Fair", "Good", "Great"]), pick("Did we explain everything clearly?", ["Yes", "Partly", "No"]), long("What should we improve?", optional)]),
  wellness: form("How are you doing?", "You can skip any question.", "Send", "Thanks for checking in", [scale("How was your week?", "Hard", "Great", optional), scale("How is your energy?", "Low", "High", optional), scale("How well do you sleep?", "Badly", "Well", optional), long("What would help you?", optional), pick("Would you like someone to contact you?", YES, optional), f("email", "email", "Email", { ...optional, ...when("would_you_like_someone_to_contact_you", "Yes") })]),

  // Community
  membership: form("Become a member", "", "Apply", RECEIVED, [...person(), phone(), long("Address", optional), pick("Membership type", ["Individual", "Student", "Family", "Organisation"]), long("Why do you want to join?", optional), agree("I agree to the membership rules")]),
  donation: form("Pledge a donation", "", "Pledge", ["Thank you for your support", "We'll email you how to pay."], [...person(), num("Amount"), pick("How often?", ["Once", "Every month", "Every year"]), short("In honour of", optional), pick("May we name you as a donor?", YES), long("Message", optional)]),
  petition: form("Sign the petition", "", "Sign", "Thanks for signing", [...person(), short("City and country"), long("Why does this matter to you?", optional), pick("May we show your name?", YES), agree("I support this petition")]),
  adoption: form("Adopt a pet", "", "Apply", RECEIVED, [...person(), phone({}), short("Which pet would you like to adopt?"), pick("Where do you live?", ["House", "Flat", "Farm", "Other"]), pick("Do you have other pets?", YES), pick("Are there children at home?", YES), long("Who will care for the pet during the day?"), long("Tell us about pets you have had", optional)]),
  mentee: form("Find a mentor", "", "Apply", RECEIVED, [...person(), short("What do you do?"), many("What do you want help with?", ["Career", "Engineering", "Design", "Business", "Leadership"]), long("What do you want to achieve in the next six months?"), pick("How often would you like to meet?", ["Every week", "Every two weeks", "Every month"])]),
  contributor: form("Contribute to our project", "", "Send", RECEIVED, [f("short_text", "name", "Name"), email(), link("GitHub profile"), many("How would you like to help?", ["Code", "Documentation", "Design", "Testing", "Community"]), pick("Have you contributed to open source before?", YES), long("What would you like to work on?")]),

  // Property and travel
  rental: form("Apply to rent", "", "Send application", RECEIVED, [
    part("About you"), ...person(), phone({}), long("Current address"),
    part("Work"), short("Employer", optional), short("Job title", optional), num("Monthly income"),
    part("Your move"), day("Move-in date"), num("Number of people"), pick("Do you have pets?", YES), long("Contact details of a previous landlord", optional), agree("Everything I have written is accurate"),
  ]),
  viewing: form("Book a property viewing", "", "Request viewing", ["We have your request", "We'll email you to confirm the time."], [...person(), phone({}), short("Which property?"), day("Preferred date", half), time("Preferred time", half), pick("Do you want to buy or rent?", ["Buy", "Rent"]), long("Questions about the property", optional)]),
  tenant: form("Report a repair", "", "Send report", REPLY, [f("short_text", "name", "Name"), email(), phone({}), short("Address and flat number"), pick("What needs repair?", ["Plumbing", "Electrical", "Heating or cooling", "Appliance", "Door or lock", "Something else"]), pick("How urgent is it?", ["It can wait", "This week", "Emergency"]), long("Describe the problem"), pick("May we enter if you are out?", YES)]),
  trip: form("Sign up for the trip", "", "Sign up", ["You're signed up", "We'll email you the plan."], [...person(), phone({}), day("Date of birth"), pick("Room", ["Single", "Shared"]), pick("Dietary requirements", ["None", "Vegetarian", "Vegan", "Gluten-free", "Other"]), long("Medical needs", optional), short("Emergency contact's name", half), f("phone", "emergency_phone", "Emergency contact's phone", half), agree("I agree to the trip rules")]),
  stay: form("How was your stay?", "", "Send feedback", "Thanks for staying with us", [short("Room number", optional), stars("Overall rating"), grid("How were these?", ["Check-in", "Room", "Food", "Staff"], ["Poor", "Fair", "Good", "Great"]), long("What did you like most?", optional), long("What should we improve?", optional), pick("Would you stay again?", ["Yes", "Maybe", "No"])]),
  vehicle: form("Book a vehicle", "", "Request vehicle", ["We have your request", "We'll email you to confirm."], [...colleague(), pick("Vehicle", ["Car", "Van", "Bike"]), day("Pick-up date", half), day("Drop-off date", half), short("Where are you going?"), long("What is it for?"), agree("I have a valid driving licence")]),
} satisfies Record<string, Template>;
