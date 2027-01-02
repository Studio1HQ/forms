import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/doc-page";
import { JOIN } from "@/lib/access";
import { MOST_INVITES } from "@/lib/invites";
import { AGENTS } from "@/lib/agents";
import { aiReady } from "@/lib/ai";
import { listChanges } from "@/lib/changelog";
import { FAQ, jsonLd, siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Docs",
  description: "How to make a form with AI, check GitHub stars, track referral codes, embed forms, export responses and connect a coding agent over MCP.",
  alternates: { canonical: "/docs" },
};

// Read APP_URL when the site runs, not when it is built.
export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export default function Docs() {
  const claude = AGENTS.find((agent) => agent.id === "claude-code")!;
  return (
    <>
      <DocPage
        title="Docs"
        intro="Everything One Forms can do, from your first form to connecting a coding agent."
        highlights={[
        { title: "Describe it", text: "Write what you need, and choose the template that fits." },
        { title: "Check it", text: "Change any text, or tell the AI what to change." },
        { title: "Share it", text: "Send the link, or put the form on your own website." },
        { title: "Read the answers", text: "See charts, or export everything as CSV." },
      ]}
      sections={[
          {
            id: "start",
            title: "Make your first form",
            body: (
              <>
                <ol>
                  <li>Log in. If you don&apos;t have an account, choose <Link href={JOIN.path}>{JOIN.label}</Link>.</li>
                  <li>On the dashboard, start describing the form. Templates that fit appear as you type. Choose one, or press Enter to open the first. Questions you mention, such as a phone number or T-shirt size, are added for you. You can also browse all templates or start with a blank form. If no template covers what you need, choose &ldquo;Write this form with AI&rdquo;, which uses one credit.</li>
                  <li>Make it yours. Click any text to change it, or tell the AI what to change.</li>
                  <li>Press Publish. If something is missing, you see what it is and where. Then copy the form&apos;s link from the window that opens, or later from Share at the top of the form.</li>
                  <li>To start from a form you already have, press the three dots beside it in the sidebar and choose Make a copy. The copy is a draft with the same questions, look and settings. Responses and referral codes stay with the first form.</li>
                  <li>To keep the list of forms tidy, make folders with the button above it, then press the three dots beside a form and choose Move to folder. Choose Archive there for a form you are done with: it goes to Archived at the end of the list and keeps its responses. Archiving doesn&apos;t close a form, so to end a live one, also press Published and choose Stop taking responses. Take it out of the archive in the same menu. In an organization, everyone sees the same folders and archive, and everyone except viewers can change them.</li>
                  <li>To stop taking responses on a certain date or after a certain number of them, open Settings in the editor and look under &ldquo;Close the form by itself&rdquo;. The date is in your own time zone. To open the form again, change or remove the limit there.</li>
                  <li>To invite people by email, open the Share page and paste their addresses under &ldquo;Invite people by email&rdquo;. Each gets one email with your name and a link to the form. You can invite {MOST_INVITES} people a week, to all your forms together, and anyone can ask not to be invited again.</li>
                  <li>For posters and slides, press Share, choose QR code and download it as a PNG or SVG.</li>
                  <li>To let someone else see the responses, send them the viewer link, also on the Share page. They can read and export responses but can&apos;t change the form.</li>
                  <li>To work on forms with your team, create an <Link href="/settings/organization">organization</Link> in Settings and add people by email or with its invite link. Then add a form there or on its Share page. Each person has a role: viewers see forms and responses, editors also change and publish forms, admins also manage people and can delete any form, and owners can also give the organization an icon, rename it or delete it. The invite link makes people viewers unless you choose editor.</li>
                </ol>
                <p>Edits save by themselves, also while a form is live. Each AI request uses one credit. Editing by hand is free.</p>
              </>
            ),
          },
          {
            id: "questions",
            title: "Question types",
            body: (
              <table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>What it accepts</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><th scope="row">Short and long answer</th><td>Free text, on one line or several.</td></tr>
                  <tr><th scope="row">Email, phone, link, number, date</th><td>Checked for the right format before a response is accepted. A link needs no https://, so example.com is enough.</td></tr>
                  <tr><th scope="row">Dropdown, single choice, multiple choice</th><td>Only the options you list. Press &ldquo;Add &lsquo;Other&rsquo; with a text box&rdquo; to let people type an answer of their own.</td></tr>
                  <tr><th scope="row">Agreement</th><td>A tick box, for example for your rules or privacy notice.</td></tr>
                  <tr><th scope="row">Social profile</th><td>A LinkedIn, X, Instagram or GitHub profile. People type their username or paste a link, and you get the full address.</td></tr>
                  <tr><th scope="row">File upload</th><td>One picture, such as a screenshot or a photo. It is made smaller, and deleted 40 days after the response is sent. For logos and documents, turn on &ldquo;Keep the original file&rdquo;: people can then send a PNG, JPG, WebP, GIF, SVG, PDF, AI or EPS file of up to 4 MB, and you get it unchanged for as long as the response.</td></tr>
                  <tr><th scope="row">GitHub star check</th><td>A GitHub username that has starred your repository, or up to five repositories. If a Social profile question before it asks for their GitHub, that account is checked and people aren’t asked again.</td></tr>
                  <tr><th scope="row">Referral code</th><td>A code you created for a community or partner.</td></tr>
                </tbody>
              </table>
            ),
          },
          {
            id: "sections",
            title: "Sections and conditions",
            body: <p>A section starts a new step in the form. Give a section or question a condition to show it only after a certain answer, such as team questions for people who chose “I have a team”. Hidden questions are never required. The Back button of a phone or browser goes to the step before, and reloading the page keeps the answers.</p>,
          },
          {
            id: "design",
            title: "Design",
            body: <p>Open Design in the editor to choose a dark or light background and a banner. You can upload your own picture as the banner, or describe one and copy a prompt for an image tool. The prompt includes the right size. Drag the banner to choose which part shows, and pull its lower edge to change its height. The banner is also the picture people see when the form&apos;s link is shared. To show another one, upload it under Link preview, best at 1200 × 630 pixels. Apps remember a link&apos;s picture for a while, so a link you already shared can keep the old one.</p>,
          },
          {
            id: "text",
            title: "Links, bold text and lists",
            body: <p>Questions, descriptions, the introduction, the note above the button and the message after submitting can have links, and words that are bold, italic or underlined. Select some words, then press Bold, Italic, Underline or Link beside the box, or paste a link over them. Press it again to take it away. Remove formatting leaves only the words of what you selected, or of the whole text if nothing is selected. You can also type it: <code>[our rules](https://example.com)</code>, <code>**bold**</code>, <code>*italic*</code> and <code>__underlined__</code>. The introduction, section and text descriptions, the message after submitting and the confirmation email can also have lists, with <code>-</code> or <code>1.</code> at the start of each line, and headings, with <code>##</code>. In those texts on the form, a coupon or other code typed as <code>`SAVE10`</code> gets a Copy button. Links open in a new tab, so nobody loses their answers. Options and the form&apos;s title stay plain, and so do people&apos;s answers.</p>,
          },
          {
            id: "stars",
            title: "GitHub star checks",
            body: <p>Add the question and enter the repository as owner/name. People type their GitHub username or paste a link to their profile, and One Forms looks up that account&apos;s public stars, so it works for any public repository, including one you don&apos;t own. The check runs by itself as they finish typing. Someone who hasn&apos;t starred yet gets a button that opens the repository, and is checked again when they come back. Use &quot;Add another repository&quot; to ask for up to five: people enter their username once and see a tick or a button for each. Use &quot;Add a picture&quot; under a repository to show, say, the project&apos;s banner: each one then gets its own card, with the picture above its star. Put the question after a section to give it a page of its own. It accepts one response per GitHub account. Turn on &quot;Ask people to sign in to GitHub&quot; on the question when you need proof that the account is theirs. GitHub can take a moment to show a new star. Only a person&apos;s 1,000 most recent stars are searched.</p>,
          },
          {
            id: "referrals",
            title: "Referral codes",
            body: <p>Open Share on a form, then Referrals. Create a code for each person or community that sends people to you. Share its link, which ends in <code>?ref=CODE</code>. You can also make a code on the Share page with &ldquo;New code&rdquo;, which puts it on the link, the QR code and the embed code there. To let people type a code instead, turn on &ldquo;Let people type a code&rdquo; on the Referrals page: it adds a Referral code question to the form. A typed code wins over the link. Someone who opens a link and comes back within 30 days by the plain link, in the same browser, still counts for that code, and the newest link they opened wins. A full stop, bracket or quote that a chat app left behind the code is ignored. Pausing a code stops new registrations from counting, and past ones keep their source. The page shows how often each link was opened and how many registrations came from it. If the form has a GitHub star check, it also shows how many of those people starred. That counts everyone whose star was confirmed, including people who had starred before. <Link href="/overview">Overview</Link> adds these up over all your forms: codes with the same name count as one person.</p>,
          },
          {
            id: "embed",
            title: "Put a form on your website",
            body: (
              <>
                <p>Open Share on a form and choose how it appears under &ldquo;Add it to your website&rdquo;. For a button, set its text, style, colour and corners, then copy the code. A popup button opens the form over your page:</p>
                <pre>
                  <code>{`<button type="button" data-one-form="YOUR_FORM">Register</button>\n<script src="${siteUrl}/embed.js" async></script>`}</code>
                </pre>
                <p>To show the form inside the page, replace the button with this:</p>
                <pre>
                  <code>{`<div data-one-form-inline="YOUR_FORM"></div>`}</code>
                </pre>
                <p>Some site builders remove scripts. Use a link button there, which opens the form in a new tab, or an iframe with a height you set:</p>
                <pre>
                  <code>{`<iframe src="${siteUrl}/embed/YOUR_FORM" title="Register" style="width:100%;height:700px;border:0"></iframe>`}</code>
                </pre>
                <p>If your site builder asks for a link to embed instead of code, choose Iframe and press &ldquo;Copy link only&rdquo;.</p>
              </>
            ),
          },
          {
            id: "responses",
            title: "Responses",
            body: (
              <>
                <p>The Responses page has three tabs. Summary lists who responded and shows a chart or the answers for each question. Question shows everyone&apos;s answer to one question, and Individual shows one person&apos;s answers. You can copy a chart as a picture, see every response in a table and download a CSV with one column per question. Times are in your own time zone, and charts count days in UTC.</p>
                <p>If someone sent more than one response from the same email address, each of them says so. To delete a response, open it under Individual and press Delete. Deleting a form deletes its responses too.</p>
                <p>After submitting, people can read their answers and send another response. If each person should answer only once, turn off &ldquo;Let people submit another response&rdquo; in the form&apos;s Settings.</p>
              </>
            ),
          },
          {
            id: "connections",
            title: "Slack and Google Sheets",
            body: <p>Open a form&apos;s Settings in the editor and look under Connections. You can send each new response to a Slack channel, a Google Sheet or both, and the steps are shown there. A spreadsheet also gets the responses you already have. One Forms writes only in its own tab: keep its columns in their order, and add your own to the right. If something stops working, the reason is shown in the same place.</p>,
          },
          {
            id: "blast",
            title: "Email the people who answered",
            body: (
              <>
                <p>Open Summary on the Responses page and press &ldquo;Write a message&rdquo;. It can go to everyone, to people who gave one answer to a question, to those who came by one referral code, or to people who match both. You see how many people that is, and can send yourself a test first. Your form needs an Email question.</p>
                <p>Each address gets the message once, and replies come to you. Your <Link href="/settings/plans">plan</Link> says how many of these emails you can send a month. Keep the page open while they are sent, or come back later and press Continue. Anyone can stop your messages with the link in each email.</p>
              </>
            ),
          },
          {
            id: "emails",
            title: "Emails",
            body: (
              <>
                <p>If your form has an Email question, people get a confirmation at the address they enter. It has your form&apos;s theme and banner, and shows the heading and message you set for after submitting, but not their answers. To write your own, open the form&apos;s Settings in the editor and press &ldquo;Edit the email&rdquo;: you can change its subject, heading and message, see how it looks, and send yourself a test. It always says which form it is about, so nobody mistakes it for an email about their account. If you don&apos;t want it, turn off &ldquo;Email people a confirmation&rdquo; there.</p>
                <p>Turn on &ldquo;Email me new responses&rdquo; in the same place to hear about each response. A form sends at most 20 of these a day, to the person who made it.</p>
              </>
            ),
          },
          {
            id: "overview",
            title: "Overview",
            body: <p>Press <Link href="/overview">Overview</Link> in the sidebar to see every form you can open, with its status, views, responses, response rate and latest response. You can search, filter and sort them. Archived forms still count in the totals, and are listed when you search or choose Archived. Below them are the people and communities who sent registrations, over all forms. Views are only shown for forms you can change.</p>,
          },
          {
            id: "insights",
            title: "Insights",
            body: (
              <>
                <p>The Insights page shows how many people opened a published form, hour by hour or day by day, with the newest visits listed as they arrive. It also shows where they came from: the site that linked to the form, their city, and whether they were on a phone or a computer. Choose the past 24 hours, 7, 30 or 90 days. A form with referral codes also gets a Referrals table there: for each person or community, how often their link was opened in that period, how many people registered, and the rate between the two, with a line for people who came without a code.</p>
                <p>To tell your own posts apart, add <code>?utm_source=newsletter</code> to the form&apos;s link, with any name you like. <code>utm_medium</code> and <code>utm_campaign</code> are kept too. A page that shows the form inside it passes its own tags on.</p>
                <p>A visit counts once per browser tab in half an hour, so reloading doesn&apos;t add to it, and link previews and search engines aren&apos;t counted. Visits to a draft or closed form aren&apos;t counted, and your own visits to the live form are. No cookie is set and no IP address is kept. Only people who can change the form see this page.</p>
              </>
            ),
          },
          {
            id: "mcp",
            title: "Connect a coding agent (MCP)",
            body: (
              <>
                <p>
                  One Forms works with {new Intl.ListFormat("en").format(AGENTS.map((agent) => agent.name))}. Open <Link href="/mcp">MCP</Link>, create a key and copy the setup for your agent. For {claude.name}, it looks like this:
                </p>
                <pre>
                  <code>{claude.setup(`${siteUrl}/api/mcp`, "YOUR_KEY")}</code>
                </pre>
                <p>Then ask your agent for a form. It can create, list, read, change and publish your forms, and create referral codes. It can&apos;t read responses. Delete a key on the same page to cut off an agent.</p>
              </>
            ),
          },
          {
            id: "logos",
            title: "Logos",
            body: (
              <p>
                Download the One Forms logo as PNG files from <Link href="/assets">Assets</Link>.
              </p>
            ),
          },
          {
            id: "whats-new",
            title: "What’s new",
            body: listChanges(aiReady()).map(({ id, date, title, text }) => (
              <div key={id} id={id}>
                <p>
                  <b>{title}</b> · {day.format(new Date(date))}
                </p>
                <p style={{ marginTop: "0.25rem" }}>{text}</p>
              </div>
            )),
          },
          {
            id: "questions-answers",
            title: "Common questions",
            body: FAQ.map(({ q, a }) => (
              <div key={q}>
                <p>
                  <b>{q}</b>
                </p>
                <p style={{ marginTop: "0.25rem" }}>{a}</p>
              </div>
            )),
          },
        ]}
      />
      <script
        {...jsonLd({
          "@type": "FAQPage",
          mainEntity: FAQ.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
        })}
      />
    </>
  );
}
