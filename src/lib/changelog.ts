/** What changed for people who make forms, newest first. The help menu shows the newest three marked main: new features, not improvements. */
export const CHANGES: { date: string; title: string; text: string; main?: true }[] = [
  { date: "2026-12-26", title: "Roles in organizations", main: true, text: "Everyone in an organization is now an owner, admin, editor or viewer. Viewers see forms and responses, editors also change and publish forms, admins also manage people, and owners can also rename or delete the organization. Choose a role when you add someone, and for the invite link. People who were members are editors, so nothing changed for them. A form's admins are now called its viewers." },
  { date: "2026-12-25", title: "Star checks that check themselves", text: "People type their GitHub username or paste a link to their profile, and the star is checked as they finish. If they haven't starred yet, a button opens the repository, and the check runs again when they come back. The hackathon template now asks for the star on a page of its own, and forms with several pages show which page you are on." },
  { date: "2026-12-25", title: "Star checks without sign-in", text: "A GitHub star check now asks for a username and reads that account's public stars, so nobody has to authorize anything. Turn on \"Ask people to sign in to GitHub\" on the question if you need proof the account is theirs." },
  { date: "2026-12-25", title: "Insights", main: true, text: "A new tab on every form shows how many people opened it, when, and where they came from: the site that linked to it, their city, your referral links and the utm_source in the link." },
  { date: "2026-12-25", title: "Organizations", main: true, text: "Create one in Settings, add people by email or link, and put forms in it. Everyone in it can see responses, change the forms and publish them." },
  { date: "2026-12-25", title: "New Responses page", main: true, text: "The arrow beside Responses shows how many people responded and who came last. The page shows who responded, a pie chart for each choice, everyone's answer to one question, or one person's answers. Charts can be copied as pictures." },
  { date: "2026-12-25", title: "Adjustable banners", text: "In Design, drag the banner picture to choose what shows, and pull its lower edge to make it taller or shorter." },
  { date: "2026-12-25", title: "Over 130 templates", main: true, text: "Describe a form on the dashboard, and templates that fit appear as you type. Questions you mention are added for you. Starting a form no longer uses credits." },
  { date: "2026-12-25", title: "Logo downloads", text: "The One Forms logo, icon and banner are on the Assets page as PNG files." },
  { date: "2026-12-25", title: "Rebuilt form editor", text: "Edit questions in place, import them from another form, and add scales, ratings, grids, pictures and videos." },
  { date: "2026-12-25", title: "Form admins", main: true, text: "Share a link that lets other people see a form's responses." },
];

/** The part of the docs that explains a change, as a link target. */
export const changeId = (title: string) => `new-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
