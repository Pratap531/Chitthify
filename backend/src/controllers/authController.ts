import { Request, Response } from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";

import googleClient from "../config/google";
import prisma from "../config/prisma";

const SCOPES = ["openid", "email", "profile"];

export function googleLogin(_req: Request, res: Response) {
  const state = crypto.randomBytes(32).toString("hex");

  res.cookie("oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    maxAge: 10 * 60 * 1000,
  });

  const authorizationUrl = googleClient.generateAuthUrl({
    access_type: "online",
    scope: SCOPES,
    state,
    prompt: "select_account",
  });

  return res.redirect(authorizationUrl);
}

export async function googleCallback(
  req: Request,
  res: Response
) {
  try {
    const { code, state, error } = req.query;

    if (error) {
      return res.status(400).json({
        error: String(error),
      });
    }

    if (
      typeof code !== "string" ||
      typeof state !== "string"
    ) {
      return res.status(400).json({
        error: "Missing OAuth code or state",
      });
    }

    const savedState = req.cookies.oauth_state;

    res.clearCookie("oauth_state");

    if (!savedState || savedState !== state) {
      return res.redirect("/auth/google");
  }

    // Exchange authorization code for Google tokens
    const { tokens } = await googleClient.getToken(code);

  if (!tokens.id_token || !tokens.access_token) {
    return res.status(400).json({
      error: "Google did not return the required tokens",
    });
  }

  // Verify the Google ID token
  const ticket = await googleClient.verifyIdToken({
    idToken: tokens.id_token,
    audience: process.env.GOOGLE_CLIENT_ID,
  });

  const payload = ticket.getPayload();

  if (!payload?.sub || !payload.email) {
    return res.status(400).json({
      error: "Invalid Google account information",
    });
  }

  // Get the user's current Google profile
  googleClient.setCredentials(tokens);

  const { data: googleProfile } =
    await googleClient.request<{
      sub: string;
      email: string;
      name?: string;
      picture?: string;
    }>({
      url: "https://openidconnect.googleapis.com/v1/userinfo",
    });

  console.log(
    "Google profile picture received:",
    googleProfile.picture ? "YES" : "NO"
  );

  // Create or update local user
  const user = await prisma.user.upsert({
    where: {
      email: payload.email,
    },

    update: {
      googleId: payload.sub,
      name:
        googleProfile.name ||
        payload.name ||
        payload.email,
      avatarUrl:
        googleProfile.picture ||
        payload.picture ||
        null,
    },

    create: {
      googleId: payload.sub,
      email: payload.email,
      name:
        googleProfile.name ||
        payload.name ||
        payload.email,
      avatarUrl:
        googleProfile.picture ||
        payload.picture ||
        null,
    },
  });

  // Create our application JWT
  const token = jwt.sign(
    {
      userId: user.id,
      email: user.email,
    },
    process.env.JWT_SECRET!,
    {
      expiresIn: "7d",
    }
  );

  // Store JWT in HTTP-only cookie
  res.cookie("reachinbox_token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  // Redirect back to frontend
  return res.redirect(
    process.env.FRONTEND_URL ||
    "http://localhost:5173"
  );
} catch (error) {
  console.error("Google OAuth error:", error);

  return res.status(500).json({
    error: "Google authentication failed",
  });
}
}

export async function getCurrentUser(
  req: Request,
  res: Response
) {
  try {
    const token = req.cookies.reachinbox_token;

    if (!token) {
      return res.status(401).json({
        authenticated: false,
      });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET!
    ) as {
      userId: string;
    };

    const user = await prisma.user.findUnique({
      where: {
        id: decoded.userId,
      },

      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        authenticated: false,
      });
    }

    return res.json({
      authenticated: true,
      user,
    });
  } catch (error) {
    console.error(
      "Get current user error:",
      error
    );

    return res.status(401).json({
      authenticated: false,
    });
  }
}

export function logout(
  _req: Request,
  res: Response
) {
  res.clearCookie("reachinbox_token");

  return res.json({
    message: "Logged out successfully",
  });
}