import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  await authenticate.admin(request);
  return {
    // eslint-disable-next-line no-undef
    supportEmail: process.env.SUPPORT_EMAIL || "support@example.com",
  };
};

const FAQ = [
  [
    "The button isn't showing on my store",
    "Open the Settings page and check that setup step 2 is done. If not, click \"Enable in theme editor\", make sure the WhatsApp Chat Button toggle is on, and press Save in the theme editor. Also check that \"Show the WhatsApp button\" and your number are saved here.",
  ],
  [
    "Which number format do I use?",
    "Pick your country, then type your number without the country code or a leading 0. For India, 98765 43210 with +91. Use \"Test this number\" to check it opens the right chat.",
  ],
  [
    "The button covers my cookie banner or back-to-top button",
    "Move it with Button position > Custom position, or in the theme editor open the app embed and raise \"Extra space from bottom\".",
  ],
  [
    "What do Smart Messages do?",
    "On Premium you can add the product name, price, variant, link or cart total to your message. Customers' WhatsApp opens with the details of the product they were looking at.",
  ],
  [
    "How do I change or cancel my plan?",
    "On the Settings page, use the Your plan card and click Upgrade plan or Change or cancel plan. Shopify's plan page opens, where you can switch plans or go back to the free plan. Charges appear on your regular Shopify invoice.",
  ],
  [
    "What happens if I cancel Premium?",
    "Nothing breaks. The button keeps working with your main message. Variables are removed, and your Premium settings are kept in case you come back.",
  ],
  [
    "Does the app slow my store down?",
    "No. On the Free plan the button is plain HTML and CSS (about 3 KB) with no JavaScript. Premium adds one small deferred script (about 5 KB).",
  ],
  [
    "Do you store customer data?",
    "No. We only store your button settings. We never see your customers' WhatsApp messages.",
  ],
];

export default function Help() {
  const { supportEmail } = useLoaderData();
  return (
    <s-page heading="Help">
      <s-section heading="Frequently asked questions">
        <s-stack direction="block" gap="large">
          {FAQ.map(([q, a]) => (
            <s-stack key={q} direction="block" gap="small-200">
              <s-heading>{q}</s-heading>
              <s-paragraph>{a}</s-paragraph>
            </s-stack>
          ))}
        </s-stack>
      </s-section>
      <s-section slot="aside" heading="Contact support">
        <s-paragraph>Still stuck? We usually reply within one business day.</s-paragraph>
        <s-button href={`mailto:${supportEmail}`}>Email {supportEmail}</s-button>
      </s-section>
    </s-page>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
