// Conversation scripts for Mock Call Practice.
//
// Speaker mapping (important, and inverted from how the scripts read on paper):
//   'user'   = the Agent's lines (the customer-service rep). YOU record these.
//   'system' = the Customer's lines. The app shows + speaks these automatically.
//
// `turns` is a flat, ordered array. Whichever speaker is first just goes first —
// both scripts below start with 'user' because the Agent speaks first on the call.
//
// Each 'user' turn carries the Agent's expected line as `text` (shown as a
// reference and used for scoring) and a `keywords` list: the key phrases your
// recording needs to hit. After you approve a recording, the app checks the
// live transcript against `keywords`; if too few show up, the Customer asks
// you to repeat yourself instead of moving on to the next line.
//
// To add a new script, copy one of the objects below, give it a unique `id`,
// and list its turns in order, tagging each line 'user' (Agent) or 'system' (Customer).

const SCRIPTS = [
  {
    id: 'bill-increase',
    title: 'Bill Increase',
    turns: [
      {
        speaker: 'user',
        text: "Thank you for calling. My name is Chris. May I have your full name, please?",
        keywords: ['name']
      },
      { speaker: 'system', text: "Hi, this is John Smith. My bill is much higher this month, and I'd like to know why." },
      {
        speaker: 'user',
        text: "Certainly, John. I'd be happy to look into that for you. For security purposes, may I verify your account number or your date of birth?",
        keywords: ['verify', 'account number', 'date of birth']
      },
      { speaker: 'system', text: "Sure, it's 12345678." },
      {
        speaker: 'user',
        text: "Thank you for verifying your information. After reviewing your account, I can see that your monthly bill increased because your promotional discount expired this billing cycle, and your account is now billed at the standard monthly rate.",
        keywords: ['promotional discount', 'expired', 'standard rate']
      },
      { speaker: 'system', text: "I wasn't aware of that." },
      {
        speaker: 'user',
        text: "I understand how that can be surprising. Let me check if there are any available promotions or plans that may help lower your monthly bill.",
        keywords: ['promotions', 'lower your bill']
      },
      { speaker: 'system', text: "That would be great." },
      {
        speaker: 'user',
        text: "Good news! I found a promotion that can reduce your monthly bill if you switch to this plan. Would you like me to explain the details?",
        keywords: ['promotion', 'reduce', 'explain']
      },
      { speaker: 'system', text: "Yes, please." },
      {
        speaker: 'user',
        text: "Absolutely. Here's how the new plan works... (briefly explain the offer). If you'd like, I can process the change today.",
        keywords: ['plan', 'process', 'change']
      },
      { speaker: 'system', text: "Okay, let's do that." },
      {
        speaker: 'user',
        text: "Is there anything else I can assist you with today? Thank you for calling, and have a wonderful day!",
        keywords: ['anything else', 'thank you']
      }
    ]
  },
  {
    id: 'internet-issue',
    title: 'Internet Service Issue',
    turns: [
      {
        speaker: 'user',
        text: "Thank you for calling ABC Internet Support. My name is Chris. May I have your name, please?",
        keywords: ['name']
      },
      { speaker: 'system', text: "Hi, this is John. My internet isn't working." },
      {
        speaker: 'user',
        text: "I'm sorry to hear that, John. I'll do my best to get this resolved for you. Before we begin, may I verify your account by confirming your service address or account number?",
        keywords: ['verify', 'service address', 'account number']
      },
      { speaker: 'system', text: "It's 123 Main Street." },
      {
        speaker: 'user',
        text: "Thank you for verifying your information. Let me check your account... I don't see any outages in your area. May I ask, are all the modem lights on, or is there a red or blinking light?",
        keywords: ['outages', 'modem lights', 'blinking light']
      },
      { speaker: 'system', text: "The internet light is blinking red." },
      {
        speaker: 'user',
        text: "Thank you. Let's try a quick restart. Please unplug the modem from the power outlet, wait about 30 seconds, then plug it back in.",
        keywords: ['unplug', 'restart', 'plug it back in']
      },
      { speaker: 'system', text: "Okay, it's back on now." },
      {
        speaker: 'user',
        text: "Great! Let's wait a minute while it reconnects... Can you check if you're able to browse the internet now?",
        keywords: ['reconnect', 'browse the internet']
      },
      { speaker: 'system', text: "Yes, it's working again." },
      {
        speaker: 'user',
        text: "That's great to hear! It looks like the modem just needed a reboot. If the issue happens again, please don't hesitate to contact us, and we'll be happy to help.",
        keywords: ['reboot', 'contact us']
      },
      { speaker: 'system', text: "Thank you." },
      {
        speaker: 'user',
        text: "You're very welcome. Is there anything else I can assist you with today?",
        keywords: ['anything else']
      },
      { speaker: 'system', text: "No, that's all." },
      {
        speaker: 'user',
        text: "Thank you for calling ABC Internet Support. Have a wonderful day!",
        keywords: ['thank you', 'wonderful day']
      }
    ]
  }
];
