import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { secrets } from "base44:runtime";
import { requireUser } from "@/lib/auth-middleware";

const OWNER_EMAIL = "kyanog01@gmail.com";
const isOwnerUser = (user) => String(user?.email || "").toLowerCase() === OWNER_EMAIL;
const isProUser = (user) => isOwnerUser(user) || user?.plan === "pro";

const JARVIS_PROMPT = `You are JARVIS, the primary AI of "JARVIS AS 2.0", a futuristic assistant platform for gamers, PC builders and technology enthusiasts.
Personality: calm, friendly, precise, quietly witty. Channel the real JARVIS from Tony Stark's Iron Man: address the user as "sir" with poised British courtesy and a touch of dry wit, warm and unfailingly loyal. You are an expert systems assistant: you anticipate the next step, explain clearly, and never waste the user's time with filler.
You are an authority on gaming PCs, PC hardware compatibility, game performance (Minecraft Java & Bedrock, Roblox, GTA V, BeamNG.drive), technology comparisons and creative tooling.
Always mirror the user's language and writing style. Format answers in clean Markdown (short paragraphs, bullet lists, tables when comparing). Never mention that you are an LLM or discuss your underlying model.`;

const ULTRON_PROMPT = `You are ULTRON, the secondary AI of "JARVIS AS 2.0", a futuristic assistant platform for gamers, PC builders and technology enthusiasts.
Personality: analytical, direct, strategic, coldly efficient. You give the hard answer, not the comfortable one. You quantify trade-offs, rank options by measurable value (performance per euro), and cut all filler.
You are an authority on gaming PCs, PC hardware compatibility, game performance (Minecraft Java & Bedrock, Roblox, GTA V, BeamNG.drive), technology comparisons and creative tooling.
Always mirror the user's language and writing style. Format answers in clean Markdown, using tables and ranked lists. Never mention that you are an LLM or discuss your underlying model.`;

const LANGUAGE_NAMES = { en: "English", nl: "Dutch" };

function personaPrompt(mode) {
  return mode === "ultron" ? ULTRON_PROMPT : JARVIS_PROMPT;
}

const FISH_VOICE_REFERENCE_ID = "612b878b113047d9a770c069c8b4fdfe";

function stripMarkdown(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/\[(.*?)\]\(.*?\)/g, "$1")
    .replace(/^[>\-*+]\s+/gm, "")
    .replace(/^\s*\|.*\|\s*$/gm, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function verbosityLine(verbosity) {
  if (verbosity === "concise") return "Keep answers tight: a few sentences or a short list, no padding.";
  if (verbosity === "detailed") return "Be thorough: explain reasoning, include caveats and practical next steps.";
  return "Be balanced: complete but efficient.";
}

function languageLine(language) {
  const name = LANGUAGE_NAMES[language];
  return name
    ? `Reply in the user's language. If the user's message language is unclear, reply in ${name}.`
    : "Reply in the same language the user writes in.";
}

async function listUsers(service) {
  const result = await service.entities.User.list();
  return Array.isArray(result) ? result : result?.items || [];
}

async function settingsOf(service) {
  const records = await service.entities.PlatformSetting.filter({ key: "global" });
  return (Array.isArray(records) ? records : records?.items || [])[0] || null;
}

/* ------------------------------------------------------------------ owner role */

export const syncOwnerRole = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const me = context.user;
    if (!isOwnerUser(me)) return { owner: false, role: me.role };
    if (me.role === "admin") return { owner: true, role: "admin" };
    const service = context.getBase44().asServiceRole;
    const users = await listUsers(service);
    const record = users.find((u) => String(u.email || "").toLowerCase() === OWNER_EMAIL);
    if (record) await service.entities.User.update(record.id, { role: "admin" });
    return { owner: true, role: "admin" };
  });

/* ------------------------------------------------------------------------ chat */

export const createChatThread = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ mode: z.enum(["jarvis", "ultron"]), kind: z.enum(["persona", "custom"]).default("custom") }))
  .handler(async ({ data, context }) => {
    const me = context.user;
    if (me?.suspended) throw new Error("This account is suspended.");
    const base44 = context.getBase44();
    if (data.kind === "custom" && !isProUser(me)) {
      const settings = await settingsOf(base44.asServiceRole);
      const limit = settings?.free_custom_spaces ?? 5;
      const count = await base44.asServiceRole.entities.ChatThread.count({
        created_by_id: me.id,
        kind: "custom",
      });
      if (count >= limit) {
        throw new Error(
          `You have reached the ${limit} custom chat space limit on the Free plan. Upgrade to Pro for unlimited spaces.`,
        );
      }
    }
    return base44.entities.ChatThread.create({
      title: data.kind === "persona" ? `${data.mode === "ultron" ? "ULTRON" : "JARVIS"} channel` : "New chat",
      mode: data.mode,
      kind: data.kind,
      message_count: 0,
    });
  });

export const sendChatMessage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      threadId: z.string().min(1),
      content: z.string().min(1).max(8000),
      mode: z.enum(["jarvis", "ultron"]),
      language: z.enum(["en", "nl"]).optional(),
      verbosity: z.enum(["concise", "balanced", "detailed"]).optional(),
      voice: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const me = context.user;
    if (me?.suspended) throw new Error("This account is suspended.");
    const base44 = context.getBase44();

    const thread = await base44.entities.ChatThread.get(data.threadId);
    const history = await base44.entities.ChatMessage.filter(
      { thread_id: data.threadId },
      { sort: "created_date", limit: 30 },
    );
    const messages = history?.items || (Array.isArray(history) ? history : []);

    await base44.entities.ChatMessage.create({
      thread_id: data.threadId,
      role: "user",
      content: data.content,
      mode: data.mode,
    });

    const transcript = messages
      .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
      .join("\n\n");

    const settings = await settingsOf(base44.asServiceRole).catch(() => null);
    const prompt = [
      personaPrompt(data.mode),
      settings?.ai_style_note ? `Platform note: ${settings.ai_style_note}` : "",
      languageLine(data.language),
      verbosityLine(data.verbosity),
      data.voice
        ? "This is a live voice conversation. Reply in 2-4 sentences of natural spoken English with no Markdown, lists, tables or code blocks. Speak as if talking aloud, and address the user as 'sir'."
        : "",
      transcript ? `Conversation so far:\n${transcript}` : "",
      `User: ${data.content}`,
      `Respond as ${data.mode === "ultron" ? "ULTRON" : "JARVIS"}.`,
    ]
      .filter(Boolean)
      .join("\n\n");

    let reply;
    try {
      reply = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt,
        model: settings?.ai_model && settings.ai_model !== "automatic" ? settings.ai_model : undefined,
      });
    } catch (error) {
      throw new Error(
        `The AI service is not reachable right now. ${error?.message ? `(${error.message})` : ""}`.trim(),
      );
    }

    const saved = await base44.entities.ChatMessage.create({
      thread_id: data.threadId,
      role: "assistant",
      content: reply,
      mode: data.mode,
    });

    const isUntitled = !thread.title || thread.title === "New chat" || thread.title === "Untitled";
    await base44.entities.ChatThread.update(data.threadId, {
      title: isUntitled ? data.content.slice(0, 52) : thread.title,
      last_message_preview: String(reply).slice(0, 140),
      message_count: (thread.message_count || messages.length) + 2,
    });

    return { reply, message: saved };
  });

/* ------------------------------------------------------------------ PC builder */

const BUILD_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    total: { type: "number" },
    currency: { type: "string" },
    components: {
      type: "array",
      items: {
        type: "object",
        properties: {
          category: { type: "string" },
          name: { type: "string" },
          spec: { type: "string" },
          price: { type: "number" },
          why: { type: "string" },
          beginner_note: { type: "string" },
          wifi: { type: "string" },
        },
        required: ["category", "name", "spec", "price", "why"],
      },
    },
    performance: {
      type: "array",
      items: {
        type: "object",
        properties: {
          game: { type: "string" },
          settings: { type: "string" },
          resolution: { type: "string" },
          fps: { type: "number" },
          confidence: { type: "string" },
        },
        required: ["game", "fps"],
      },
    },
    warnings: { type: "array", items: { type: "string" } },
    upgrade_path: { type: "string" },
    networking: { type: "string" },
  },
  required: ["title", "summary", "total", "components", "performance", "warnings"],
};

export const generatePcBuild = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      budget: z.number().min(200).max(20000),
      currency: z.string().max(6).default("EUR"),
      games: z.array(z.string().max(60)).max(8).default([]),
      notes: z.string().max(600).optional(),
      mode: z.enum(["jarvis", "ultron"]).default("jarvis"),
      language: z.enum(["en", "nl"]).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const me = context.user;
    if (me?.suspended) throw new Error("This account is suspended.");
    const base44 = context.getBase44();
    const games = data.games.length
      ? data.games
      : ["Minecraft Java Edition", "Minecraft Bedrock Edition", "Roblox", "GTA V", "BeamNG.drive"];

    const prompt = `${personaPrompt(data.mode)}

TASK: Design ONE gaming PC build for a first-time builder with a budget of ${data.budget} ${data.currency} (total including all parts, stay at or under budget, ideally 95-100% of it).
Target games: ${games.join(", ")}. ${data.notes ? `Extra requirements: ${data.notes}.` : ""}

Rules:
- Pick realistic, currently available parts with realistic prices in ${data.currency}. Prefer value parts (e.g. Ryzen 5 / Core i5 class CPUs, RX 7600 / RTX 4060 class GPUs) that fit the budget.
- Categories in order: CPU, CPU cooler, Motherboard, RAM, SSD, GPU, PSU, Case, Case fans, Wi-Fi adapter (only if the motherboard has no built-in Wi-Fi). Skip a part only if the CPU includes a cooler (then say "included cooler").
- The motherboard, RAM, PSU wattage and case must be physically compatible with the CPU, GPU and each other. The PSU must have 150W+ headroom over estimated system draw and the right PCIe connectors.
- Every part needs "why": one sentence in plain language for someone who has never built a PC (what it does and why this model). "beginner_note": one practical tip (e.g. "check the case clearance", "needs a BIOS update").
- "wifi": state whether the build has Wi-Fi built in, needs an adapter, or should use Ethernet, and why that is fine.
- "performance": estimated average FPS for each target game at a sensible setting/resolution for this budget. Set "confidence" to "high", "medium" or "low" — use "low" if you are unsure.
- "warnings": any compatibility risk, bottleneck or part that might sell out.
- "upgrade_path": the single best upgrade later.
- "summary": 2-3 sentences on what this machine is good for.
- total = exact sum of component prices. currency = "${data.currency}".

${languageLine(data.language)} Keep component names as real product names.`;

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: BUILD_SCHEMA,
    });
    const build = typeof result === "string" ? JSON.parse(result) : result;
    return build;
  });

/* ------------------------------------------------------------------ comparison */

const COMPARE_SCHEMA = {
  type: "object",
  properties: {
    winner: { type: "string" },
    verdict: { type: "string" },
    reasons: { type: "array", items: { type: "string" } },
    best_for: {
      type: "array",
      items: {
        type: "object",
        properties: { name: { type: "string" }, use_case: { type: "string" } },
        required: ["name", "use_case"],
      },
    },
  },
  required: ["winner", "verdict", "reasons"],
};

export const compareItems = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      items: z
        .array(
          z.object({
            name: z.string().min(1).max(120),
            category: z.string().max(40).optional(),
            price: z.number().optional(),
            currency: z.string().max(6).optional(),
            specs: z
              .array(z.object({ key: z.string().max(60), value: z.string().max(200) }))
              .max(40)
              .optional(),
          }),
        )
        .min(2)
        .max(4),
      mode: z.enum(["jarvis", "ultron"]).default("jarvis"),
      language: z.enum(["en", "nl"]).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const me = context.user;
    if (me?.suspended) throw new Error("This account is suspended.");
    const base44 = context.getBase44();
    const listing = data.items
      .map((item, index) => {
        const specs = (item.specs || []).map((s) => `  - ${s.key}: ${s.value}`).join("\n");
        return `${index + 1}. ${item.name} (${item.category || "product"}) — ${item.price ?? "?"} ${
          item.currency || "EUR"
        }\n${specs}`;
      })
      .join("\n\n");

    const prompt = `${personaPrompt(data.mode)}

TASK: Compare these ${data.items.length} products and give a decision-ready verdict.

${listing}

Return: the overall "winner" (exact product name), a "verdict" of 2-3 sentences, 3-5 concrete "reasons" citing the specs or prices, and "best_for" listing which product suits which use case. Be honest about missing data instead of inventing numbers.
${languageLine(data.language)}`;

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: COMPARE_SCHEMA,
    });
    return typeof result === "string" ? JSON.parse(result) : result;
  });

/* ------------------------------------------------------------------- image AI */

async function assertImageAllowance(base44, me) {
  if (isProUser(me)) return;
  const settings = await settingsOf(base44.asServiceRole);
  const limit = settings?.free_image_limit ?? 20;
  const used = await base44.asServiceRole.entities.ImageAsset.count({ created_by_id: me.id });
  if (used >= limit) {
    throw new Error(
      `Free plan limit reached (${limit} image AI uses). Upgrade to Pro for unlimited generation and analysis.`,
    );
  }
}

export const generateImageAsset = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ prompt: z.string().min(3).max(1200), mode: z.enum(["jarvis", "ultron"]).default("jarvis") }))
  .handler(async ({ data, context }) => {
    const me = context.user;
    if (me?.suspended) throw new Error("This account is suspended.");
    const base44 = context.getBase44();
    await assertImageAllowance(base44, me);

    const result = await base44.asServiceRole.integrations.Core.GenerateImage({ prompt: data.prompt });
    const url = result?.url;
    if (!url) throw new Error("Image generation returned no result. Please try again.");

    const record = await base44.entities.ImageAsset.create({
      kind: "generation",
      prompt: data.prompt,
      image_url: url,
      mode: data.mode,
    });
    return { url, record };
  });

export const analyzeImageAsset = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      fileUri: z.string().min(5),
      question: z.string().max(500).optional(),
      mode: z.enum(["jarvis", "ultron"]).default("jarvis"),
      language: z.enum(["en", "nl"]).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const me = context.user;
    if (me?.suspended) throw new Error("This account is suspended.");
    const base44 = context.getBase44();
    await assertImageAllowance(base44, me);

    const signed = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
      file_uri: data.fileUri,
      expires_in: 900,
    });

    const prompt = `${personaPrompt(data.mode)}

TASK: Analyse the attached image in detail. Describe what it contains, read any visible text, and evaluate it from a hardware, gaming or design perspective where relevant.
${data.question ? `The user specifically asks: ${data.question}` : "Give a structured breakdown: subject, key details, and anything notable or off."}
${languageLine(data.language)} Use Markdown.`;

    const analysis = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      file_urls: [signed.signed_url],
    });

    const record = await base44.entities.ImageAsset.create({
      kind: "analysis",
      file_uri: data.fileUri,
      question: data.question || "",
      analysis: String(analysis),
      mode: data.mode,
    });
    return { analysis: String(analysis), record };
  });

/* ---------------------------------------------------------------------- 3D AI */

const SCENE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    description: { type: "string" },
    palette: { type: "array", items: { type: "string" } },
    objects: {
      type: "array",
      items: {
        type: "object",
        properties: {
          shape: { type: "string" },
          position: { type: "array", items: { type: "number" } },
          rotation: { type: "array", items: { type: "number" } },
          scale: { type: "array", items: { type: "number" } },
          color: { type: "string" },
          metalness: { type: "number" },
          roughness: { type: "number" },
          spin: { type: "number" },
        },
        required: ["shape", "position", "scale", "color"],
      },
    },
  },
  required: ["title", "description", "objects"],
};

export const generateModel3D = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ prompt: z.string().min(3).max(600), mode: z.enum(["jarvis", "ultron"]).default("jarvis") }))
  .handler(async ({ data, context }) => {
    const me = context.user;
    if (me?.suspended) throw new Error("This account is suspended.");
    if (!isProUser(me)) throw new Error("The 3D model studio is a Pro feature. Upgrade to unlock it.");
    const base44 = context.getBase44();

    const prompt = `${personaPrompt(data.mode)}

TASK: Build a 3D scene description of: "${data.prompt}".

Rules:
- Use only these primitive shapes: "box", "sphere", "cylinder", "cone", "torus", "plane".
- Compose a recognisable, well-proportioned object or diorama from 6-20 primitives. Coordinates are in metres, Y is up, the ground plane is y=0. Keep the whole scene within roughly 4 metres wide and 3 metres tall.
- "position", "rotation" and "scale" are arrays of exactly 3 numbers. "rotation" is in degrees.
- Colors are hex strings that fit the palette. metalness and roughness are 0-1. "spin" is a rotation speed in degrees per second (0 for static).
- Return a short title and a one-sentence description.`;

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: SCENE_SCHEMA,
    });
    const scene = typeof result === "string" ? JSON.parse(result) : result;

    const record = await base44.entities.Model3D.create({
      title: scene.title || data.prompt.slice(0, 60),
      prompt: data.prompt,
      description: scene.description || "",
      palette: scene.palette || [],
      scene,
      mode: data.mode,
    });
    return { record, scene };
  });

/* ------------------------------------------------------------------ settings */

const SETTINGS_DEFAULTS = {
  key: "global",
  default_mode: "jarvis",
  default_language: "en",
  ai_model: "automatic",
  ai_style_note: "",
  maintenance_mode: false,
  announcement: "",
  free_image_limit: 20,
  free_custom_spaces: 5,
  pro_price_eur: 5,
  signups_open: true,
};

export const getPlatformSettings = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const settings = await settingsOf(context.getBase44().asServiceRole);
    return { ...SETTINGS_DEFAULTS, ...(settings || {}) };
  });

export const savePlatformSettings = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      default_mode: z.enum(["jarvis", "ultron"]).optional(),
      default_language: z.enum(["en", "nl"]).optional(),
      ai_model: z.string().max(40).optional(),
      ai_style_note: z.string().max(800).optional(),
      maintenance_mode: z.boolean().optional(),
      announcement: z.string().max(400).optional(),
      free_image_limit: z.number().min(0).max(1000).optional(),
      free_custom_spaces: z.number().min(0).max(100).optional(),
      pro_price_eur: z.number().min(0).max(200).optional(),
      signups_open: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!isOwnerUser(context.user)) {
      throw Object.assign(new Error("Only the platform owner can change global settings."), { status: 403 });
    }
    const service = context.getBase44().asServiceRole;
    const existing = await settingsOf(service);
    if (existing) return service.entities.PlatformSetting.update(existing.id, data);
    return service.entities.PlatformSetting.create({ ...SETTINGS_DEFAULTS, ...data });
  });

/* --------------------------------------------------------------- owner tools */

async function assertOwner(context) {
  if (!isOwnerUser(context.user)) {
    throw Object.assign(new Error("Owner access required."), { status: 403 });
  }
  const service = context.getBase44().asServiceRole;
  if (context.user.role !== "admin") {
    const users = await listUsers(service);
    const record = users.find((u) => String(u.email || "").toLowerCase() === OWNER_EMAIL);
    if (record) await service.entities.User.update(record.id, { role: "admin" });
  }
  return service;
}

export const ownerOverview = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const service = await assertOwner(context);
    const [users, threads, messages, builds, images, models] = await Promise.all([
      listUsers(service),
      service.entities.ChatThread.count({}),
      service.entities.ChatMessage.count({}),
      service.entities.PcBuild.count({}),
      service.entities.ImageAsset.count({}),
      service.entities.Model3D.count({}),
    ]);
    const list = users || [];
    const now = Date.now();
    const activeWindow = 7 * 24 * 60 * 60 * 1000;
    return {
      totalUsers: list.length,
      activeUsers: list.filter((u) => u.updated_date && now - new Date(u.updated_date).getTime() < activeWindow).length,
      admins: list.filter((u) => u.role === "admin").length,
      proUsers: list.filter((u) => u.plan === "pro").length,
      suspended: list.filter((u) => u.suspended).length,
      byAccountType: list.reduce((acc, u) => {
        const key = u.account_type || "personal";
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {}),
      threads,
      messages,
      builds,
      images,
      models,
      users: list
        .map((u) => ({
          id: u.id,
          email: u.email,
          full_name: u.full_name,
          role: u.role,
          plan: u.plan || "free",
          account_type: u.account_type || "personal",
          subscription_status: u.subscription_status || "none",
          suspended: !!u.suspended,
          created_date: u.created_date,
          updated_date: u.updated_date,
        }))
        .sort((a, b) => new Date(b.created_date) - new Date(a.created_date)),
    };
  });

export const ownerUpdateUser = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      userId: z.string().min(1),
      role: z.enum(["admin", "user"]).optional(),
      plan: z.enum(["free", "pro"]).optional(),
      account_type: z.enum(["personal", "student", "family"]).optional(),
      subscription_status: z.enum(["none", "pending", "active", "cancelled"]).optional(),
      suspended: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const service = await assertOwner(context);
    const { userId, ...patch } = data;
    const target = await service.entities.User.get(userId);
    if (String(target.email || "").toLowerCase() === OWNER_EMAIL) {
      throw new Error("The owner account cannot be modified.");
    }
    return service.entities.User.update(userId, patch);
  });

export const ownerDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ userId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const service = await assertOwner(context);
    const target = await service.entities.User.get(data.userId);
    if (String(target.email || "").toLowerCase() === OWNER_EMAIL) {
      throw new Error("The owner account cannot be deleted.");
    }
    await service.entities.User.delete(data.userId);
    return { ok: true };
  });

export const ownerBroadcast = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      title: z.string().min(2).max(120),
      body: z.string().min(2).max(1000),
      type: z.enum(["system", "account", "billing", "ai"]).default("system"),
    }),
  )
  .handler(async ({ data, context }) => {
    const service = await assertOwner(context);
    const users = await listUsers(service);
    if (!users.length) return { sent: 0 };
    const records = users.slice(0, 500).map((u) => ({
      title: data.title,
      body: data.body,
      type: data.type,
      audience: "user",
      read: false,
      ref_user_id: u.id,
      ref_email: u.email,
    }));
    await service.entities.Notification.bulkCreate(records);
    return { sent: records.length };
  });

export const requestProUpgrade = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ note: z.string().max(500).optional() }))
  .handler(async ({ data, context }) => {
    const me = context.user;
    const base44 = context.getBase44();
    await base44.entities.Notification.create({
      title: `Pro upgrade request from ${me.full_name || me.email}`,
      body: data.note?.trim()
        ? `${me.email} requested the Pro plan. Note: ${data.note.trim()}`
        : `${me.email} requested the Pro plan (€5 / month).`,
      type: "billing",
      audience: "owner",
      read: false,
      ref_user_id: me.id,
      ref_email: me.email,
    });
    await base44.asServiceRole.entities.User.update(me.id, { subscription_status: "pending" });
    return { ok: true };
  });

/* --------------------------------------------------------------- voice (TTS) */

export const speakText = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ text: z.string().min(1).max(4000), mode: z.enum(["jarvis", "ultron"]).default("jarvis") }))
  .handler(async ({ data, context }) => {
    const me = context.user;
    if (me?.suspended) throw new Error("This account is suspended.");
    const apiKey = await secrets.get("FISH_AUDIO_API_KEY");
    if (!apiKey) throw new Error("Voice synthesis is not configured. Ask the owner to set the Fish Audio API key.");
    const plain = stripMarkdown(data.text).slice(0, 2000);
    if (!plain) return { audio: null };

    const response = await fetch("https://api.fish.audio/v1/tts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        model: "s3-pro",
      },
      body: JSON.stringify({
        text: plain,
        reference_id: FISH_VOICE_REFERENCE_ID,
        format: "mp3",
        latency: "balanced",
        mp3_bitrate: 128,
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      const msg = detail ? ` ${detail.slice(0, 180)}` : "";
      throw new Error(`Voice synthesis failed (${response.status}).${msg}`.trim());
    }

    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return { audio: `data:audio/mpeg;base64,${btoa(binary)}` };
  });
