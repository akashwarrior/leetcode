import { brandName } from "@/lib/brand";
import { betterAuth, APIError } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/email";

const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;
const GITHUB_URL_PATTERN = /^https:\/\/(www\.)?github\.com\/[a-zA-Z0-9-]+$/;
const AVATAR_DATA_URL_PATTERN =
  /^data:image\/(gif|jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_AVATAR_DATA_URL_LENGTH = 2_000_000;

function normalizeOptionalString(
  raw: unknown,
  invalidMessage: string,
): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "string") {
    throw new APIError("BAD_REQUEST", { message: invalidMessage });
  }
  return raw.trim() || null;
}

function validateImageUrl(raw: unknown): string | null {
  const value = normalizeOptionalString(raw, "Invalid image URL.");
  if (!value) return null;
  if (value.startsWith("data:")) {
    if (
      value.length > MAX_AVATAR_DATA_URL_LENGTH ||
      !AVATAR_DATA_URL_PATTERN.test(value)
    ) {
      throw new APIError("BAD_REQUEST", {
        message: "Image must be a valid GIF, JPEG, PNG, or WebP file.",
      });
    }
    return value;
  }
  if (value.length > 500) {
    throw new APIError("BAD_REQUEST", { message: "Image URL is too long." });
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("Invalid protocol");
    }
    return parsed.toString();
  } catch {
    throw new APIError("BAD_REQUEST", {
      message: "Image must be a valid http(s) URL.",
    });
  }
}

function validateGithubUrl(raw: unknown): string | null {
  const value = normalizeOptionalString(raw, "Invalid GitHub URL.");
  if (!value) return null;
  const normalized = value.replace(/\/+$/, "");
  if (normalized.length > 200 || !GITHUB_URL_PATTERN.test(normalized)) {
    throw new APIError("BAD_REQUEST", {
      message: "GitHub URL must look like https://github.com/your-handle",
    });
  }
  return normalized;
}

function validateUsername(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new APIError("BAD_REQUEST", { message: "Username is invalid." });
  }
  const value = raw.trim().toLowerCase();
  if (!USERNAME_PATTERN.test(value)) {
    throw new APIError("BAD_REQUEST", {
      message:
        "Username must be 3–24 characters using letters, numbers, or underscores.",
    });
  }
  return value;
}

function validateName(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new APIError("BAD_REQUEST", { message: "Name is invalid." });
  }
  const value = raw.trim();
  if (value.length === 0 || value.length > 80) {
    throw new APIError("BAD_REQUEST", {
      message: "Name must be between 1 and 80 characters.",
    });
  }
  return value;
}

async function assertUsernameAvailable(
  username: string,
  excludeUserId?: string,
) {
  const existing = await prisma.user.findUnique({
    where: { username },
    select: { id: true },
  });
  if (existing && existing.id !== excludeUserId) {
    throw new APIError("CONFLICT", {
      message: "That username is already taken.",
    });
  }
}

async function generateUniqueUsername(name: string, email: string) {
  const base = (name || email.split("@")[0] || "coder")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 16);

  const prefix =
    base.length >= 3 ? base : base ? `coder_${base}`.slice(0, 16) : "coder";

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const suffix =
      attempt === 0 ? "" : `_${Math.floor(1000 + Math.random() * 9000)}`;
    const candidate = `${prefix}${suffix}`;
    const existing = await prisma.user.findUnique({
      where: { username: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }

  return `coder_${Date.now().toString(36)}`;
}

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

export const auth = betterAuth({
  baseURL: process.env.BASE_URL ?? "http://localhost:3000",
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  user: {
    deleteUser: {
      enabled: true,
    },
    additionalFields: {
      username: {
        type: "string",
        required: false,
      },
      githubUrl: {
        type: "string",
        required: false,
      },
      role: {
        type: "string",
        required: false,
        defaultValue: "USER",
        input: false,
      },
      globalRank: {
        type: "number",
        required: false,
        input: false,
      },
      rating: {
        type: "number",
        required: false,
        defaultValue: 1500,
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const rawUsername = (user as { username?: unknown }).username;
          let username: string;

          if (typeof rawUsername === "string" && rawUsername.trim()) {
            username = validateUsername(rawUsername);
            await assertUsernameAvailable(username);
          } else {
            username = await generateUniqueUsername(
              user.name,
              user.email ?? "",
            );
          }

          return {
            data: {
              ...user,
              name: validateName(user.name),
              image: validateImageUrl(user.image),
              githubUrl: validateGithubUrl(
                (user as { githubUrl?: unknown }).githubUrl,
              ),
              username,
            },
          };
        },
        after: async (user) => {
          await prisma.notification
            .create({
              data: {
                userId: user.id,
                type: "WELCOME",
                title: `Welcome to ${brandName}`,
                body: "Pick a problem from the catalog or join the next weekly contest to get on the board.",
                href: "/problems",
              },
            })
            .catch((error) => {
              console.error("Failed to create welcome notification:", error);
            });
        },
      },
      update: {
        before: async (data, ctx) => {
          const next = { ...data } as Record<string, unknown>;

          if ("name" in next) {
            next.name = validateName(next.name);
          }

          if ("username" in next) {
            const username = validateUsername(next.username);
            await assertUsernameAvailable(
              username,
              ctx?.context.session?.user?.id,
            );
            next.username = username;
          }

          if ("githubUrl" in next) {
            next.githubUrl = validateGithubUrl(next.githubUrl);
          }

          if ("image" in next) {
            next.image = validateImageUrl(next.image);
          }

          return { data: next };
        },
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    async sendResetPassword({ user, url }) {
      await sendMail({
        to: user.email,
        subject: `Reset your ${brandName} password`,
        text: `Hi ${user.name},\n\nReset your password using this link (expires shortly):\n${url}\n\nIf you didn't request this, you can safely ignore this email.`,
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }) {
      await sendMail({
        to: user.email,
        subject: `Verify your ${brandName} email`,
        text: `Hi ${user.name},\n\nConfirm your email address by visiting:\n${url}\n\nWelcome to ${brandName}!`,
      });
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 60,
  },
  ...(googleClientId && googleClientSecret
    ? {
        socialProviders: {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        },
      }
    : {}),
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
export type SessionUser = Session["user"];
