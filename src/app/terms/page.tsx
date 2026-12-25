import type { Metadata } from "next";
import { DocPage } from "@/components/doc-page";
import { CONTACT } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The agreement between you and Studio1 when you use One Forms.",
  alternates: { canonical: "/terms" },
};

const mail = <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;

export default function Terms() {
  return (
    <DocPage
      title="Terms of Service"
      updated="December 25, 2026"
      intro="These terms are the agreement between you and Studio1 (“Studio1”, “we”, “us”) for using One Forms. By creating an account or using the service, you accept them. If you don’t agree, please don’t use One Forms."
      highlights={[
        { title: "Your content is yours", text: "We use it only to run the service for you." },
        { title: "You decide what to ask", text: "You are responsible for the data you collect." },
        { title: "Check what AI writes", text: "Review every change before you publish the form." },
        { title: "Leave whenever you want", text: "Export first, then ask us to close your account." },
      ]}
      sections={[
        {
          id: "accounts",
          title: "Your account",
          body: (
            <ul>
              <li>You must be old enough to enter into a contract where you live. If you use One Forms for an organisation, you confirm that you may accept these terms for it.</li>
              <li>Access is currently limited to people with a Studio1 email address. Registering interest doesn&apos;t guarantee access.</li>
              <li>Give accurate details, and keep your password and agent keys secret. You are responsible for what happens through them. Tell us promptly if you think someone else has access.</li>
            </ul>
          ),
        },
        {
          id: "content",
          title: "Your content and responses",
          body: (
            <>
              <p>Your forms, pictures and the responses you collect remain yours. You give us permission to host, copy, process and display them only as needed to run the service for you and keep it secure.</p>
              <p>You confirm that you have the rights to what you upload and publish. You can export responses at any time.</p>
            </>
          ),
        },
        {
          id: "responsibilities",
          title: "Collecting data from people",
          body: (
            <>
              <p>When you publish a form, you decide what to ask and why. For the personal data in its responses, you are the controller and we act on your instructions as your processor. You agree to:</p>
              <ul>
                <li>tell people who you are and how you will use their answers, and have a legal basis for it;</li>
                <li>ask only for what you need, and handle requests from the people who answered;</li>
                <li>follow the privacy and marketing laws that apply to you.</li>
              </ul>
              <p>We process responses only to provide the service, keep them confidential and protected, and delete them when you delete the form. The <a href="/privacy#sharing">Privacy Policy</a> lists the services that help us. If your organisation needs a signed data processing agreement, write to {mail}.</p>
            </>
          ),
        },
        {
          id: "use",
          title: "What isn’t allowed",
          body: (
            <>
              <p>Don&apos;t use One Forms to:</p>
              <ul>
                <li>break the law, or deceive, harass or harm anyone;</li>
                <li>collect passwords, card numbers or other login or payment details, or pretend to be someone else;</li>
                <li>collect sensitive data, such as health information, without the safeguards and permission the law requires;</li>
                <li>send spam, spread malware, or publish content that violates other people&apos;s rights;</li>
                <li>get around limits, probe or disrupt the service, or access data that isn&apos;t yours;</li>
                <li>resell the service without our written agreement.</li>
              </ul>
            </>
          ),
        },
        {
          id: "ai",
          title: "AI features",
          body: <p>What AI writes can be wrong or incomplete. Check every form before you publish it. You are responsible for what you publish. Starting from a template or a blank form is free. Each AI request uses one credit, and a request that fails gives it back.</p>,
        },
        {
          id: "payment",
          title: "Plans, credits and payment",
          body: (
            <>
              <p>The free plan includes credits to try One Forms. Paid plans, their prices and what they include are shown on the Plans page before you pay. Prices don&apos;t include taxes unless they say so. Credits have no cash value and can&apos;t be transferred.</p>
              <p>With a setup request, we do a piece of work for you, such as building a form. Each plan includes a number of them a month, and unused ones don&apos;t carry over. If a request is too big for one, we will tell you before we start.</p>
              <p>We will tell you before a price change affects a plan you are paying for. Nothing here limits any right to a refund that the law gives you.</p>
            </>
          ),
        },
        {
          id: "third-parties",
          title: "Other services",
          body: <p>One Forms works with services run by others, such as Google, GitHub and your coding agent. Their own terms apply to them, and we aren&apos;t responsible for what they do. A star check depends on what GitHub reports at that moment.</p>,
        },
        {
          id: "service",
          title: "The service itself",
          body: (
            <>
              <p>One Forms, its name, design and software belong to Studio1 or its licensors. You may use them only as part of the service. If you send us ideas, we may use them without owing you anything.</p>
              <p>We improve One Forms over time, so features may change or end. We work to keep it available, but don&apos;t promise that it will be uninterrupted or free of errors. Features marked “Coming soon” aren&apos;t part of what you are buying.</p>
            </>
          ),
        },
        {
          id: "ending",
          title: "Ending or suspending an account",
          body: (
            <>
              <p>You can stop at any time, and ask us to delete your account by writing to {mail}. Export anything you want to keep first.</p>
              <p>We may suspend or close an account that breaks these terms, puts others at risk or that the law requires us to close. Where we reasonably can, we will tell you first and give you time to export your data.</p>
            </>
          ),
        },
        {
          id: "liability",
          title: "Warranties and liability",
          body: (
            <>
              <p>To the extent the law allows, One Forms is provided “as is”, without warranties of any kind, whether express or implied.</p>
              <p>To the same extent, Studio1 isn&apos;t liable for indirect or consequential losses, or for lost profits, revenue or data. Our total liability for any claim is limited to what you paid us for One Forms in the 12 months before it arose.</p>
              <p>If someone makes a claim against us because of your forms or your use of their responses, you will cover the reasonable costs it causes us. Nothing in these terms limits liability that can&apos;t be limited by law, or your rights as a consumer.</p>
            </>
          ),
        },
        {
          id: "law",
          title: "Law and disputes",
          body: <p>These terms are governed by the laws of the place where Studio1 is established, and its courts decide disputes, unless the law where you live gives you other rights. Please write to us first, so that we can try to settle the matter together.</p>,
        },
        {
          id: "changes",
          title: "Changes and contact",
          body: <p>We may update these terms. We will change the date at the top, and tell account holders about important changes before they apply. If you keep using One Forms after that, the new terms apply. Translations are for convenience, and the English version is the one that applies. If one part turns out to be invalid, the rest still stands. Questions? Write to {mail}.</p>,
        },
      ]}
    />
  );
}
