"use client";

import { useMemo, useState, useTransition } from "react";
import {
  SAMPLE_CAMPAIGNS,
  SAMPLE_CONNECTION,
  SAMPLE_CONTACTS,
  SAMPLE_OUTBOX,
  SAMPLE_TEMPLATES,
  type Campaign,
  type Contact,
  type OutboxItem,
  type Template,
} from "@/lib/sample-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  MessageSquareText,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  Sparkles,
} from "lucide-react";

const tagLabel: Record<Contact["tag"], string> = {
  lead: "Lead",
  customer: "Customer",
  vip: "VIP",
};

const statusTone: Record<
  Campaign["status"] | OutboxItem["status"],
  string
> = {
  draft: "bg-stone-200 text-stone-700",
  running: "bg-emerald-100 text-emerald-800",
  paused: "bg-amber-100 text-amber-900",
  done: "bg-sky-100 text-sky-900",
  queued: "bg-amber-100 text-amber-900",
  sent: "bg-emerald-100 text-emerald-800",
  failed: "bg-rose-100 text-rose-800",
};

function fillName(body: string, name: string) {
  return body.replaceAll("{{name}}", name.split(" ")[0] ?? name);
}

export function RelayDashboard() {
  const [contacts] = useState(SAMPLE_CONTACTS);
  const [templates, setTemplates] = useState(SAMPLE_TEMPLATES);
  const [campaigns, setCampaigns] = useState(SAMPLE_CAMPAIGNS);
  const [outbox, setOutbox] = useState(SAMPLE_OUTBOX);
  const [query, setQuery] = useState("");
  const [selectedContactId, setSelectedContactId] = useState(
    SAMPLE_CONTACTS[0]?.id ?? "",
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    SAMPLE_TEMPLATES[0]?.id ?? "",
  );
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendNotice, setSendNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [templateOpen, setTemplateOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateBody, setNewTemplateBody] = useState("");
  const [newTemplateCategory, setNewTemplateCategory] =
    useState<Template["category"]>("follow-up");
  const [templateError, setTemplateError] = useState<string | null>(null);

  const filteredContacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.tag.includes(q),
    );
  }, [contacts, query]);

  const selectedContact = contacts.find((c) => c.id === selectedContactId);
  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId);

  function queueMessage() {
    setSendError(null);
    setSendNotice(null);
    if (!selectedContact || !selectedTemplate) {
      setSendError("Pick a contact and a template first.");
      return;
    }
    startTransition(() => {
      const preview = fillName(selectedTemplate.body, selectedContact.name);
      const item: OutboxItem = {
        id: `o-${Date.now()}`,
        contactName: selectedContact.name,
        phone: selectedContact.phone,
        preview: preview.slice(0, 48) + (preview.length > 48 ? "…" : ""),
        status: "queued",
        at: new Date().toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setOutbox((prev) => [item, ...prev]);
      setSendNotice(
        `Queued sample message to ${selectedContact.name}. Connect Meta Cloud API later to send for real.`,
      );
    });
  }

  function saveTemplate() {
    setTemplateError(null);
    if (!newTemplateName.trim() || !newTemplateBody.trim()) {
      setTemplateError("Name and message body are required.");
      return;
    }
    const next: Template = {
      id: `t-${Date.now()}`,
      name: newTemplateName.trim(),
      body: newTemplateBody.trim(),
      category: newTemplateCategory,
      updatedAt: "Just now",
    };
    setTemplates((prev) => [next, ...prev]);
    setSelectedTemplateId(next.id);
    setNewTemplateName("");
    setNewTemplateBody("");
    setTemplateOpen(false);
  }

  function toggleCampaign(id: string) {
    setCampaigns((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        if (c.status === "running") return { ...c, status: "paused" };
        if (c.status === "paused" || c.status === "draft")
          return { ...c, status: "running" };
        return c;
      }),
    );
  }

  return (
    <div className="relative min-h-full overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.18),transparent_45%),radial-gradient(ellipse_at_bottom_right,rgba(20,83,45,0.12),transparent_40%),linear-gradient(160deg,#f4f7f2_0%,#e8efe6_48%,#dfe9e2_100%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2240%22 viewBox=%220 0 40 40%22%3E%3Cg fill=%22%23166534%22 fill-opacity=%220.04%22%3E%3Cpath d=%22M0 39h40v1H0zM39 0v40h1V0z%22/%3E%3C/g%3E%3C/svg%3E')]"
      />

      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-3">
            <p className="font-display text-4xl tracking-tight text-emerald-950 sm:text-5xl">
              Relay
            </p>
            <p className="max-w-xl text-base text-emerald-950/70 sm:text-lg">
              Draft templates, queue WhatsApp follow-ups, and run audience
              campaigns from one quiet desk.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="secondary"
              className="rounded-md bg-emerald-900/90 px-2.5 py-1 text-emerald-50"
            >
              <Radio className="size-3.5" />
              Sample data
            </Badge>
            <div className="rounded-lg border border-emerald-900/10 bg-white/70 px-3 py-2 text-sm text-emerald-950 shadow-sm backdrop-blur">
              <div className="font-medium">{SAMPLE_CONNECTION.businessName}</div>
              <div className="text-emerald-900/60">
                {SAMPLE_CONNECTION.phone} · not connected
              </div>
            </div>
          </div>
        </header>

        <Tabs defaultValue="desk" className="gap-6">
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-white/60 p-1 backdrop-blur">
            <TabsTrigger value="desk">Desk</TabsTrigger>
            <TabsTrigger value="templates">Templates</TabsTrigger>
            <TabsTrigger value="audience">Audience</TabsTrigger>
            <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          </TabsList>

          <TabsContent value="desk" className="space-y-6">
            <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="rounded-2xl border border-emerald-950/10 bg-white/75 p-5 shadow-sm backdrop-blur sm:p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Send className="size-4 text-emerald-700" />
                  <h2 className="font-display text-xl text-emerald-950">
                    Quick send
                  </h2>
                </div>
                <p className="mb-5 text-sm text-emerald-950/65">
                  Queue a templated message to one contact. Delivery stays local
                  until a WhatsApp Business API key is bound.
                </p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-2 text-sm">
                    <span className="text-emerald-950/70">Contact</span>
                    <Select
                      value={selectedContactId}
                      onValueChange={(v) => v && setSelectedContactId(v)}
                    >
                      <SelectTrigger className="w-full bg-white">
                        <SelectValue placeholder="Choose contact" />
                      </SelectTrigger>
                      <SelectContent>
                        {contacts.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </label>

                  <label className="space-y-2 text-sm">
                    <span className="text-emerald-950/70">Template</span>
                    <Select
                      value={selectedTemplateId}
                      onValueChange={(v) => v && setSelectedTemplateId(v)}
                    >
                      <SelectTrigger className="w-full bg-white">
                        <SelectValue placeholder="Choose template" />
                      </SelectTrigger>
                      <SelectContent>
                        {templates.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </label>
                </div>

                <div className="mt-4 rounded-xl border border-dashed border-emerald-900/15 bg-emerald-50/50 p-4 text-sm text-emerald-950/80">
                  {selectedContact && selectedTemplate ? (
                    <p className="whitespace-pre-wrap">
                      {fillName(selectedTemplate.body, selectedContact.name)}
                    </p>
                  ) : (
                    <p className="text-emerald-950/50">
                      Preview appears once both fields are set.
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Button
                    onClick={queueMessage}
                    disabled={isPending}
                    className="bg-emerald-800 text-emerald-50 hover:bg-emerald-700"
                  >
                    {isPending ? (
                      <RefreshCw className="size-4 animate-spin" />
                    ) : (
                      <Send className="size-4" />
                    )}
                    Queue message
                  </Button>
                  {sendError ? (
                    <p className="text-sm text-rose-700" role="alert">
                      {sendError}
                    </p>
                  ) : null}
                  {sendNotice ? (
                    <p className="text-sm text-emerald-800" role="status">
                      {sendNotice}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-950/10 bg-emerald-950 text-emerald-50 p-5 shadow-sm sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="font-display text-xl">Outbox</h2>
                  <span className="text-xs text-emerald-100/70">
                    {outbox.length} recent
                  </span>
                </div>
                {outbox.length === 0 ? (
                  <p className="text-sm text-emerald-100/70">
                    Nothing queued yet. Send a sample message to see activity
                    here.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {outbox.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-xl border border-white/10 bg-white/5 px-3 py-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-medium">{item.contactName}</p>
                            <p className="text-xs text-emerald-100/60">
                              {item.phone} · {item.at}
                            </p>
                          </div>
                          <span
                            className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusTone[item.status]}`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-emerald-50/80">
                          {item.preview}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </TabsContent>

          <TabsContent value="templates" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl text-emerald-950">
                  Templates
                </h2>
                <p className="text-sm text-emerald-950/65">
                  Reusable replies with {"{{name}}"} placeholders.
                </p>
              </div>
              <Dialog open={templateOpen} onOpenChange={setTemplateOpen}>
                <DialogTrigger
                  render={
                    <Button className="bg-emerald-800 text-emerald-50 hover:bg-emerald-700">
                      <Plus className="size-4" />
                      New template
                    </Button>
                  }
                />
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Create template</DialogTitle>
                    <DialogDescription>
                      Saved locally in this session as sample data.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-3">
                    <Input
                      placeholder="Template name"
                      value={newTemplateName}
                      onChange={(e) => setNewTemplateName(e.target.value)}
                    />
                    <Select
                      value={newTemplateCategory}
                      onValueChange={(v) =>
                        v &&
                        setNewTemplateCategory(v as Template["category"])
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="welcome">Welcome</SelectItem>
                        <SelectItem value="follow-up">Follow-up</SelectItem>
                        <SelectItem value="promo">Promo</SelectItem>
                        <SelectItem value="support">Support</SelectItem>
                      </SelectContent>
                    </Select>
                    <Textarea
                      placeholder="Hi {{name}}, …"
                      value={newTemplateBody}
                      onChange={(e) => setNewTemplateBody(e.target.value)}
                      rows={5}
                    />
                    {templateError ? (
                      <p className="text-sm text-rose-700" role="alert">
                        {templateError}
                      </p>
                    ) : null}
                  </div>
                  <DialogFooter>
                    <Button
                      onClick={saveTemplate}
                      className="bg-emerald-800 text-emerald-50 hover:bg-emerald-700"
                    >
                      Save template
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            {templates.length === 0 ? (
              <EmptyState
                icon={<MessageSquareText className="size-5" />}
                title="No templates yet"
                body="Create your first reply template to start queuing messages."
              />
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {templates.map((t) => (
                  <li
                    key={t.id}
                    className="rounded-2xl border border-emerald-950/10 bg-white/75 p-4 backdrop-blur"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="font-medium text-emerald-950">{t.name}</p>
                      <Badge variant="secondary" className="capitalize">
                        {t.category}
                      </Badge>
                    </div>
                    <p className="text-sm text-emerald-950/70 whitespace-pre-wrap">
                      {t.body}
                    </p>
                    <p className="mt-3 text-xs text-emerald-950/45">
                      Updated {t.updatedAt}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="audience" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-display text-2xl text-emerald-950">
                  Audience
                </h2>
                <p className="text-sm text-emerald-950/65">
                  Sample contacts for campaign targeting.
                </p>
              </div>
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-emerald-900/40" />
                <Input
                  className="bg-white/80 pl-8"
                  placeholder="Search name, phone, tag"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </div>

            {filteredContacts.length === 0 ? (
              <EmptyState
                icon={<Search className="size-5" />}
                title="No matches"
                body="Try another name, phone number, or tag."
              />
            ) : (
              <ul className="overflow-hidden rounded-2xl border border-emerald-950/10 bg-white/75 backdrop-blur">
                {filteredContacts.map((c, i) => (
                  <li key={c.id}>
                    {i > 0 ? <Separator /> : null}
                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <p className="font-medium text-emerald-950">{c.name}</p>
                        <p className="text-sm text-emerald-950/60">{c.phone}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="capitalize">
                          {tagLabel[c.tag]}
                        </Badge>
                        <span className="text-xs text-emerald-950/45">
                          {c.lastSeen}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="campaigns" className="space-y-4">
            <div>
              <h2 className="font-display text-2xl text-emerald-950">
                Campaigns
              </h2>
              <p className="text-sm text-emerald-950/65">
                Pause or resume sample automations. Totals are illustrative.
              </p>
            </div>

            {campaigns.length === 0 ? (
              <EmptyState
                icon={<Sparkles className="size-5" />}
                title="No campaigns"
                body="Campaigns will show here once you create one."
              />
            ) : (
              <ul className="space-y-3">
                {campaigns.map((c) => {
                  const template = templates.find((t) => t.id === c.templateId);
                  const progress =
                    c.total === 0 ? 0 : Math.round((c.sent / c.total) * 100);
                  return (
                    <li
                      key={c.id}
                      className="rounded-2xl border border-emerald-950/10 bg-white/75 p-4 backdrop-blur sm:p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-medium text-emerald-950">
                            {c.name}
                          </p>
                          <p className="text-sm text-emerald-950/60">
                            {template?.name ?? "Template removed"} · audience{" "}
                            {c.audienceTag} · {c.scheduledFor}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-xs font-medium capitalize ${statusTone[c.status]}`}
                          >
                            {c.status}
                          </span>
                          {c.status !== "done" ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => toggleCampaign(c.id)}
                            >
                              {c.status === "running" ? (
                                <>
                                  <Pause className="size-3.5" />
                                  Pause
                                </>
                              ) : (
                                <>
                                  <Play className="size-3.5" />
                                  Run
                                </>
                              )}
                            </Button>
                          ) : null}
                        </div>
                      </div>
                      <div className="mt-4">
                        <div className="mb-1 flex justify-between text-xs text-emerald-950/55">
                          <span>
                            {c.sent} / {c.total} sent
                          </span>
                          <span>{progress}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-emerald-950/10">
                          <div
                            className="h-full rounded-full bg-emerald-700 transition-all duration-500"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-2xl border border-dashed border-emerald-950/20 bg-white/50 px-5 py-8 text-emerald-950/70">
      <div className="rounded-lg bg-emerald-900/5 p-2 text-emerald-800">
        {icon}
      </div>
      <p className="font-medium text-emerald-950">{title}</p>
      <p className="text-sm">{body}</p>
    </div>
  );
}
