import type { Metadata } from "next";
import { DocPage } from "@/components/doc-page";
import { CONTACT } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What data One Forms collects, why, who processes it, how long it is kept and the choices you have.",
  alternates: { canonical: "/privacy" },
};

const mail = <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;

// Keep this in step with src/db/schema.ts, src/lib/ai.ts, src/lib/auth.ts, src/lib/email-templates.ts, src/lib/kept-code.ts and src/lib/views.ts: it describes what they store and send.
export default function Privacy() {
  return (
    <DocPage
      title="Privacy Policy"
      updated="December 29, 2026"
      intro="This policy explains what personal data One Forms handles, why, and what you can do about it. One Forms is a product of Studio1 (“Studio1”, “we”, “us”)."
      highlights={[
        { title: "We don’t sell your data", text: "No ads, and no advertising trackers." },
        { title: "Your forms don’t train AI", text: "Responses are never sent to the AI." },
        { title: "Passwords are never stored", text: "We keep only a one-way hash." },
        { title: "You stay in control", text: "Export responses and delete forms yourself." },
      ]}
      sections={[
        {
          id: "roles",
          title: "Who is responsible for your data",
          body: (
            <>
              <p>It depends on how you use One Forms.</p>
              <ul>
                <li>
                  <b>You have an account, visit the site or register interest.</b> Studio1 decides how your data is used and is responsible for it (the “controller”).
                </li>
                <li>
                  <b>You answer someone&apos;s form.</b> The person or organisation that made the form decides what to ask and how to use your answers. They are the controller, and we store and process the answers for them (as their “processor”). Ask them first about your answers. If you can&apos;t reach them, write to us and we will pass your request on.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: "data",
          title: "What we collect",
          body: (
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">You create an account</th>
                  <td>Name, email address, and your password in hashed form. We never store the password itself. Your plan and remaining AI credits.</td>
                </tr>
                <tr>
                  <th scope="row">You use Google or GitHub to log in</th>
                  <td>Your name, email address, whether the provider has verified it, and your account ID there. We don&apos;t keep the access tokens or your profile picture.</td>
                </tr>
                <tr>
                  <th scope="row">You log in</th>
                  <td>For each session: IP address, browser type, and when it started and ends.</td>
                </tr>
                <tr>
                  <th scope="row">You make forms</th>
                  <td>The forms, pictures you upload, referral codes, and a hashed copy of any key you create for a coding agent, with when it was last used.</td>
                </tr>
                <tr>
                  <th scope="row">You register interest</th>
                  <td>Name, email address, company, company size, job title, area of focus and what you tell us about your needs.</td>
                </tr>
                <tr>
                  <th scope="row">You open a form</th>
                  <td>That the form was opened and when, the website you came from, campaign tags in the link (such as <code>utm_source</code>), the referral link you used, whether you used a phone, tablet or computer, and the city, region and country our host estimates from your IP address. We don&apos;t store the IP address with this, set a cookie for it or connect it to your answers. The form&apos;s owner sees these as totals and as a list of recent visits.</td>
                </tr>
                <tr>
                  <th scope="row">You answer a form</th>
                  <td>Your answers, the time you sent them and the referral code you used. If the form shows a video, YouTube or Vimeo plays it and receives your IP address and browser type. If the form checks for a GitHub star, also your GitHub username. If the form asks for your email address, we may send a confirmation there, and the people who manage the form can write to you through us. Each of those emails has a link that stops all messages from that form&apos;s owner. To remember that, we keep a one-way coded version of your address. If the form&apos;s owner connected Slack or Google Sheets, your answers are also sent to their channel or spreadsheet. Those copies are under the owner&apos;s control, and stay when the form is deleted here. Form owners don&apos;t see your IP address.</td>
                </tr>
                <tr>
                  <th scope="row">Someone invites you</th>
                  <td>The email address they enter, which we use to send you the invite. If it is an invite to answer a form, the people who manage that form see that you were invited. We also keep a one-way coded version of your address, so that we can remember if you ask not to be invited again.</td>
                </tr>
                <tr>
                  <th scope="row">You ask Studio1 for something</th>
                  <td>What you wrote and our reply, shown to our team with your name, email address and plan.</td>
                </tr>
                <tr>
                  <th scope="row">You open or submit a form, or try to log in</th>
                  <td>A one-way coded version of your IP address, sometimes combined with an email address, that counts attempts and stops abuse.</td>
                </tr>
              </tbody>
            </table>
          ),
        },
        {
          id: "use",
          title: "Why we use it",
          body: (
            <>
              <ul>
                <li><b>To provide the service you asked for:</b> run your account, build and publish forms, store responses, send confirmations, invites and account emails, and show the people who make forms how often they are opened and from where. This is needed for our contract with you.</li>
                <li><b>To keep it secure:</b> verify logins, limit repeated attempts and investigate misuse. This is in our legitimate interest, and yours.</li>
                <li><b>To answer you:</b> review access requests and reply to messages. This is in our legitimate interest, or is a step you asked for before joining.</li>
                <li><b>To meet legal duties</b> that apply to us.</li>
              </ul>
              <p>We don&apos;t sell personal data, show ads, or use advertising trackers or another company&apos;s analytics. We count how often each form is opened ourselves, as described above. We don&apos;t use your forms or responses to train AI models.</p>
            </>
          ),
        },
        {
          id: "ai",
          title: "How AI is used",
          body: (
            <>
              <p>When you ask the AI to change a form, we send your request and the form&apos;s current questions and text to Anthropic, which runs the Claude AI models. New forms start from templates, without AI. The result is a draft for you to check.</p>
              <p>We never send the responses people give to your forms to the AI. Please don&apos;t put personal data in your requests. Anthropic may keep requests for up to 30 days under its own terms.</p>
              <p>If you connect your own coding agent, whatever it reads from your account is handled under that agent&apos;s terms. Agents can read and change your forms, but can&apos;t read responses.</p>
            </>
          ),
        },
        {
          id: "sharing",
          title: "Who else handles data",
          body: (
            <>
              <p>We share data only with the services that run One Forms, and only what each one needs. The owner of a form can also make other account holders its viewers, who can then read and export its responses. Someone who puts a form in an organization gives everyone in that organization the same access, and lets its editors, admins and owners change the form. People in an organization see each other&apos;s name and email.</p>
              <table>
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>What for</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Neon</th>
                    <td>Our database, in Singapore. It holds the data listed above.</td>
                  </tr>
                  <tr>
                    <th scope="row">Our hosting provider</th>
                    <td>Runs the website and handles the requests your browser sends.</td>
                  </tr>
                  <tr>
                    <th scope="row">Anthropic</th>
                    <td>Changes forms when you ask the AI to, as described above.</td>
                  </tr>
                  <tr>
                    <th scope="row">Resend</th>
                    <td>Delivers our emails. It receives the address and the content of each one.</td>
                  </tr>
                  <tr>
                    <th scope="row">Google and GitHub</th>
                    <td>Log you in, if you choose them. GitHub also tells us whether a username has starred a repository.</td>
                  </tr>
                  <tr>
                    <th scope="row">Google Translate</th>
                    <td>Shows the docs or these policies in another language, only if you pick one and your browser can&apos;t translate by itself.</td>
                  </tr>
                  <tr>
                    <th scope="row">DuckDuckGo</th>
                    <td>Gives us the icons of websites that people came to a form from. We send it only the website&apos;s name, nothing about any person.</td>
                  </tr>
                </tbody>
              </table>
              <p>We may also disclose data if the law requires it, to protect people or our rights, or to a successor if the business changes hands. In that case this policy continues to apply until you are told otherwise.</p>
            </>
          ),
        },
        {
          id: "transfers",
          title: "Data in other countries",
          body: <p>These services may process data outside your country, including in Singapore and the United States. Where the law requires it, we rely on recognised safeguards for such transfers, such as standard contractual clauses.</p>,
        },
        {
          id: "retention",
          title: "How long we keep it",
          body: (
            <ul>
              <li><b>Account, forms and responses:</b> until you delete the form or ask us to delete the account. Deleting a form also deletes its responses, the record of its views, the list of people invited to it, banners and referral codes, and can&apos;t be undone.</li>
              <li><b>Pictures sent with a response:</b> 40 days from the day the response is sent, then they are deleted. A picture that was added but never sent is deleted after an hour.</li>
              <li><b>Files sent with a response,</b> such as a logo, on forms that ask for the original: as long as the response. The question says so. One that was added but never sent is deleted after an hour.</li>
              <li><b>Login sessions:</b> they end after 30 days, or when you log out. Expired ones are cleared as people use the site.</li>
              <li><b>Attempt counters:</b> they stop counting within an hour and are cleared in the same way.</li>
              <li><b>Access requests:</b> until we remove them or you ask us to.</li>
              <li><b>The coded version of an invited address:</b> for as long as One Forms sends invites, so that your choice not to get them lasts.</li>
              <li><b>Database backups:</b> deleted data can remain in our database provider&apos;s recovery history for a limited time before it is overwritten.</li>
            </ul>
          ),
        },
        {
          id: "cookies",
          title: "Cookies and browser storage",
          body: (
            <>
              <p>We use only what the site needs to work, or to remember a choice you made:</p>
              <ul>
                <li>a login cookie that lasts up to 30 days, and short-lived cookies while you log in with Google or GitHub;</li>
                <li>a cookie that proves your GitHub username, if a form that checks for a star asks you to sign in to GitHub;</li>
                <li>a cookie that remembers whether you want prices in rupees or dollars, for a year;</li>
                <li>the language you picked for the docs and policies, kept in your browser;</li>
                <li>storage in your browser tab that keeps a half-finished form or request until you send it or close the tab;</li>
                <li>storage in your browser tab that notes when you opened a form, so that reloading it isn&apos;t counted as another visit;</li>
                <li>storage in your browser that notes the referral link you opened a form by, for 30 days, so that your response counts for it if you come back later.</li>
              </ul>
            </>
          ),
        },
        {
          id: "security",
          title: "How we protect it",
          body: (
            <>
              <p>Connections to the live site and its database are encrypted. Passwords and agent keys are stored only as hashes, login cookies are signed and can&apos;t be read by scripts, and each account can reach only its own forms the forms of its organizations, and the responses of forms others have made it an admin of. Repeated login attempts are blocked for a while.</p>
              <p>No system is perfectly secure. If a breach puts your data at risk, we will tell you and the authorities as the law requires. To report a weakness, write to {mail}.</p>
            </>
          ),
        },
        {
          id: "rights",
          title: "Your rights",
          body: (
            <>
              <p>Depending on where you live, you may have the right to see, correct, export or delete your data, to object to or limit its use, to withdraw consent, and to complain to your data protection authority.</p>
              <p>You can change your name and password in Settings, export responses as a CSV file and delete forms yourself. For anything else, including deleting your account, write to {mail}. We may need to check that the request comes from you.</p>
            </>
          ),
        },
        {
          id: "children",
          title: "Children",
          body: <p>One Forms accounts are not meant for children, and we don&apos;t knowingly collect children&apos;s data for our own purposes. Anyone whose form may be answered by children is responsible for getting the consent the law requires.</p>,
        },
        {
          id: "changes",
          title: "Changes and contact",
          body: <p>If we change this policy, we will update the date at the top, and tell account holders about important changes before they apply. Questions? Write to {mail}.</p>,
        },
      ]}
    />
  );
}
