export type Contact = {
  id: string;
  name: string;
  phone: string;
  tag: "lead" | "customer" | "vip";
  lastSeen: string;
};

export type Template = {
  id: string;
  name: string;
  body: string;
  category: "welcome" | "follow-up" | "promo" | "support";
  updatedAt: string;
};

export type Campaign = {
  id: string;
  name: string;
  templateId: string;
  audienceTag: Contact["tag"] | "all";
  status: "draft" | "running" | "paused" | "done";
  sent: number;
  total: number;
  scheduledFor: string;
};

export type OutboxItem = {
  id: string;
  contactName: string;
  phone: string;
  preview: string;
  status: "queued" | "sent" | "failed";
  at: string;
};

export const SAMPLE_CONNECTION = {
  businessName: "Skolist Desk",
  phone: "+91 98XXX XX421",
  mode: "sample" as const,
};

export const SAMPLE_CONTACTS: Contact[] = [
  {
    id: "c1",
    name: "Ananya Mehta",
    phone: "+91 98100 11223",
    tag: "lead",
    lastSeen: "2h ago",
  },
  {
    id: "c2",
    name: "Rahul Kapoor",
    phone: "+91 98765 44001",
    tag: "customer",
    lastSeen: "Yesterday",
  },
  {
    id: "c3",
    name: "Priya Nair",
    phone: "+91 90012 77889",
    tag: "vip",
    lastSeen: "Just now",
  },
  {
    id: "c4",
    name: "Omar Siddiqui",
    phone: "+91 91234 55667",
    tag: "lead",
    lastSeen: "4h ago",
  },
  {
    id: "c5",
    name: "Sofia Fernandes",
    phone: "+91 97654 33221",
    tag: "customer",
    lastSeen: "3d ago",
  },
];

export const SAMPLE_TEMPLATES: Template[] = [
  {
    id: "t1",
    name: "Welcome drip",
    body: "Hi {{name}} — thanks for reaching out. How can we help you today?",
    category: "welcome",
    updatedAt: "Today",
  },
  {
    id: "t2",
    name: "Missed call follow-up",
    body: "We saw a missed call from you. Reply with a good time and we’ll call back.",
    category: "follow-up",
    updatedAt: "Mon",
  },
  {
    id: "t3",
    name: "Weekend offer",
    body: "{{name}}, this weekend only: 15% off bookings made before Sunday 6pm.",
    category: "promo",
    updatedAt: "Last week",
  },
];

export const SAMPLE_CAMPAIGNS: Campaign[] = [
  {
    id: "a1",
    name: "New lead welcome",
    templateId: "t1",
    audienceTag: "lead",
    status: "running",
    sent: 18,
    total: 42,
    scheduledFor: "Ongoing",
  },
  {
    id: "a2",
    name: "VIP weekend nudge",
    templateId: "t3",
    audienceTag: "vip",
    status: "paused",
    sent: 4,
    total: 9,
    scheduledFor: "Sat 10:00",
  },
  {
    id: "a3",
    name: "Missed-call catchup",
    templateId: "t2",
    audienceTag: "all",
    status: "draft",
    sent: 0,
    total: 25,
    scheduledFor: "Not scheduled",
  },
];

export const SAMPLE_OUTBOX: OutboxItem[] = [
  {
    id: "o1",
    contactName: "Priya Nair",
    phone: "+91 90012 77889",
    preview: "Hi Priya — thanks for reaching out…",
    status: "sent",
    at: "09:14",
  },
  {
    id: "o2",
    contactName: "Ananya Mehta",
    phone: "+91 98100 11223",
    preview: "We saw a missed call from you…",
    status: "queued",
    at: "09:18",
  },
  {
    id: "o3",
    contactName: "Omar Siddiqui",
    phone: "+91 91234 55667",
    preview: "Hi Omar — thanks for reaching out…",
    status: "failed",
    at: "08:51",
  },
];
