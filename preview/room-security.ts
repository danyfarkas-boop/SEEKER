import crypto from "node:crypto";
import type { Request, Response } from "express";

/** Room membership is a capability, never the public playerId. */
export function roomCredentials(base: string) {
  const members = new Map<string, { roomId: string; playerId: string }>();
  const cookieName = "babelseeker_room_member";
  function read(req: Request) {
    const token = req.headers.cookie?.split(";").map(c => c.trim())
      .find(c => c.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
    return token ? members.get(token) : undefined;
  }
  return {
    read,
    issue(req: Request, res: Response, roomId: string, playerId: string) {
      const old = req.headers.cookie?.split(";").map(c => c.trim())
        .find(c => c.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
      if (old) members.delete(old);
      const token = crypto.randomBytes(32).toString("base64url");
      members.set(token, { roomId, playerId });
      res.cookie(cookieName, token, {
        httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production",
        path: base, maxAge: 8 * 60 * 60 * 1000,
      });
    },
  };
}

export function validRoomPoint(value: unknown): value is { lat: number; lng: number } {
  if (!value || typeof value !== "object") return false;
  const { lat, lng } = value as { lat?: unknown; lng?: unknown };
  return typeof lat === "number" && typeof lng === "number" &&
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}
