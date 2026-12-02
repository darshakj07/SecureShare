import type { NextFunction, Request, Response } from 'express';
import type { ShareService } from '../services/shareService.js';
import type { InitShareBody } from '../validators/shareValidators.js';

function extractTokenParam(req: Request): string {
  const raw = req.params.token;
  return Array.isArray(raw) ? (raw[0] ?? '') : (raw ?? '');
}

function extractRevocationToken(req: Request): string | undefined {
  const headerToken = req.header('x-revocation-token')?.trim();
  if (headerToken) return headerToken;
  const auth = req.header('authorization');
  if (auth?.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return undefined;
}

export function createShareController(shareService: ShareService) {
  return {
    initShare: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const result = await shareService.initShare(req.body as InitShareBody);
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },

    completeShare: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const token = extractTokenParam(req);
        const revToken = extractRevocationToken(req);
        const result = await shareService.completeShare(token, revToken);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    getShareMetadata: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const token = extractTokenParam(req);
        const result = await shareService.getShareMetadata(token);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    authorizeDownload: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const token = extractTokenParam(req);
        const result = await shareService.authorizeDownload(token);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    revokeShare: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const token = extractTokenParam(req);
        const revToken = extractRevocationToken(req);
        const result = await shareService.revokeShare(token, revToken);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  };
}
