import type { Request, Response, NextFunction } from "express";

export function previewPolicy(base: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.url.startsWith(`${base}api/`)) req.url = `/${req.url.slice(base.length)}`;
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    if (/\.zip$/i.test(req.path)) return res.status(404).end();
    if (!req.path.startsWith("/api/")) return next();
    res.setHeader("Cache-Control", "no-store");
    const isolated = ["/api/admin", "/api/babel-sync"];
    if (isolated.some((prefix) => req.path === prefix || req.path.startsWith(`${prefix}/`))) {
      return res.status(403).json({
        ok: false, code: "ISOLATED_PREVIEW",
        error: "Previzualizare izolată: conturile Babel, administrarea, plățile și sincronizarea nu sunt conectate.",
      });
    }
    const ai = ["/api/streetview"];
    if (ai.includes(req.path)) {
      return res.status(503).json({
        ok: false, code: "PREVIEW_API_NOT_CONFIGURED",
        error: "Serviciul dinamic nu este configurat în această previzualizare. Nu se folosesc cheile Babel.Travel.",
      });
    }
    return next();
  };
}
