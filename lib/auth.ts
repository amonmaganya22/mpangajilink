import { compare } from "bcryptjs";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";

const credentialsSchema = z.object({
  email: z.string().email().transform((email) => email.toLowerCase()),
  password: z.string().min(1),
});

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  providers: [
    CredentialsProvider({
      name: "Email na nenosiri",
      credentials: {
        email: { label: "Barua pepe", type: "email" },
        password: { label: "Nenosiri", type: "password" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
        });
        if (!user || !(await compare(parsed.data.password, user.passwordHash))) {
          return null;
        }
        if (!user.isActive) throw new Error("ACCOUNT_SUSPENDED");

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.role = user.role;
        token.sessionVersion = user.sessionVersion;
      } else if (typeof token.userId === "string") {
        const account = await prisma.user.findUnique({
          where: { id: token.userId },
          select: { role: true, sessionVersion: true, isActive: true },
        });
        if (!account || !account.isActive || account.sessionVersion !== token.sessionVersion) {
          token.invalidated = true;
          delete token.role;
        } else {
          token.role = account.role;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && typeof token.userId === "string" && !token.invalidated) {
        session.user.id = token.userId;
        session.user.role = token.role as UserRole;
      } else if (session.user) {
        session.user.id = "";
        session.user.role = null;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
