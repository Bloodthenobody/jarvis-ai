export const OWNER_EMAIL = "kyanog01@gmail.com";

export const PLANS = {
  free: {
    key: "free",
    name: "Free",
    price: "€0",
    cadence: "forever",
    imageLimit: 20,
    customSpaces: 5,
    models3d: false,
    features: ["5 custom chat spaces", "20 image AI uses", "PC builder & comparisons", "JARVIS + ULTRON chat"],
  },
  pro: {
    key: "pro",
    name: "Pro",
    price: "€5",
    cadence: "per month",
    priceUsd: "$6",
    imageLimit: Infinity,
    customSpaces: Infinity,
    models3d: true,
    features: ["Unlimited custom chat spaces", "Unlimited image generation & analysis", "3D model studio", "Priority AI responses"],
  },
};

export const ACCOUNT_TYPES = {
  personal: { key: "personal", label: "Personal", profiles: 2 },
  student: { key: "student", label: "Student", profiles: 2 },
  family: { key: "family", label: "Family", profiles: 6 },
};

export function isOwner(user) {
  return !!user && String(user.email || "").toLowerCase() === OWNER_EMAIL;
}

export function isPro(user) {
  return isOwner(user) || user?.plan === "pro";
}

export function planKey(user) {
  if (isOwner(user)) return "pro";
  return user?.plan === "pro" ? "pro" : "free";
}

export function planName(user) {
  if (isOwner(user)) return "Owner · Unlimited";
  return user?.plan === "pro" ? "Pro" : "Free";
}

export function imageLimit(user) {
  return isPro(user) ? Infinity : PLANS.free.imageLimit;
}

export function customSpacesLimit(user) {
  return isPro(user) ? Infinity : PLANS.free.customSpaces;
}

export function canUse3D(user) {
  return isPro(user);
}

export function initialsOf(user) {
  const source = user?.full_name || user?.email || "AS";
  return source
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}
